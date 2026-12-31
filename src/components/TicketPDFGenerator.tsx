"use client";

import { Icon } from "@/components/Icon";
import { parseEventDate } from "@/utils/dateUtils";
import { useState } from "react";
import QRCode from "qrcode";

interface TicketPDFGeneratorProps {
  ticket: {
    id: string;
    quantity: number;
    ticketType?: string | null;
    event?: {
      eventName?: string;
      date?: string;
      location?: string;
      organizerName?: string;
      instructions?: string;
    };
    code?: string;
    buyerName?: string;
  };
}

type Ticket = TicketPDFGeneratorProps["ticket"];

const ORANGE = "#ff7a00";
const INK = "#2b1a0c";
const MUTED = "#74573f";
const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

// Medidas em milímetros, numa folha A4
const CARD = { x: 15, y: 20, width: 180, header: 22 };
const STUB_WIDTH = 58;
const PADDING = 10;

async function buildTicketPDF(ticket: Ticket) {
  const { default: jsPDF } = await import("jspdf"); // só quem baixa o PDF carrega a biblioteca
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const left = CARD.x + PADDING;
  const stubX = CARD.x + CARD.width - STUB_WIDTH;
  const textWidth = stubX - left - PADDING;

  const write = (text: string | string[], x: number, y: number, size: number, color: string, bold = false, align: "left" | "center" | "right" = "left") => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color);
    doc.text(text, x, y, { align, lineHeightFactor: 1.25 });
  };
  const wrap = (text: string, width: number, size: number, bold = false): string[] => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    return doc.splitTextToSize(text, width);
  };

  const title = wrap(ticket.event?.eventName || "Evento", textWidth, 19, true);
  const location = wrap(ticket.event?.location || "Local a confirmar", textWidth, 11);
  const buyer = wrap(ticket.buyerName || "Não informado", textWidth, 11, true);
  const date = parseEventDate(ticket.event?.date)?.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // A altura do cartão acompanha o texto, para nada sair da moldura
  const titleHeight = title.length * 8.4;
  const locationHeight = location.length * 5;
  const buyerHeight = buyer.length * 5;
  const bodyY = CARD.y + CARD.header;
  const bodyHeight = Math.max(88, 13 + titleHeight + 13 + 6 + locationHeight + 8 + 5 + buyerHeight + 8 + 5 + 9);

  doc.setFillColor("#fff4e8");
  doc.roundedRect(CARD.x, CARD.y, CARD.width, CARD.header + bodyHeight, 6, 6, "F");
  doc.setFillColor(ORANGE);
  doc.roundedRect(CARD.x, CARD.y, CARD.width, CARD.header, 6, 6, "F");
  doc.rect(CARD.x, bodyY - 8, CARD.width, 8, "F");

  write("Tixio", left, CARD.y + 14, 20, "#ffffff", true);
  const organizer = wrap(ticket.event?.organizerName || "", 110, 11)[0] || "";
  write(organizer, CARD.x + CARD.width - PADDING, CARD.y + 13.5, 11, "#ffffff", false, "right");

  // Picote entre os dados e o QR Code
  doc.setDrawColor(ORANGE);
  doc.setLineWidth(0.4);
  doc.setLineDashPattern([2, 2], 0);
  doc.line(stubX, bodyY + 6, stubX, bodyY + bodyHeight - 6);
  doc.setLineDashPattern([], 0);
  doc.setFillColor("#ffffff");
  doc.circle(stubX, bodyY, 4, "F");
  doc.circle(stubX, bodyY + bodyHeight, 4, "F");

  let y = bodyY + 13;
  write(title, left, y, 19, INK, true);
  y += titleHeight;

  const field = (label: string, value: string | string[], height: number, bold = false) => {
    write(label, left, y, 8.5, MUTED);
    write(value, left, y + 5, 11, INK, bold);
    y += height;
  };
  field("Data", date ? date[0].toUpperCase() + date.slice(1) : "Data a confirmar", 13);
  field("Local", location, locationHeight + 8);
  field("Titular", buyer, buyerHeight + 8, true);
  field("Ingresso", `${ticket.quantity} x ${ticket.ticketType || "Ingresso"}`, 0, true);

  if (ticket.code) {
    const center = stubX + STUB_WIDTH / 2;
    const size = 40;
    const qrY = bodyY + 17;
    const qr = await QRCode.toDataURL(ticket.code, { width: 480, margin: 1, errorCorrectionLevel: "M" });
    write("Apresente na entrada", center, bodyY + 11, 10, INK, true, "center");
    doc.addImage(qr, "PNG", center - size / 2, qrY, size, size);
    write("Código do ingresso", center, qrY + size + 7, 8, MUTED, false, "center");
    // Quebra o UUID num hífen, para caber no canhoto e continuar legível
    write([ticket.code.slice(0, 19), ticket.code.slice(19)].filter(Boolean), center, qrY + size + 12, 8, INK, false, "center");
  }

  y = bodyY + bodyHeight + 14;
  write("Antes de ir", CARD.x, y, 12, INK, true);
  y += 7;
  const instructions = (ticket.event?.instructions ?? "").split("\n").filter((line) => line.trim());
  const tips = [
    ...(instructions.length ? instructions : ["Leve um documento oficial com foto."]),
    "No celular, aumente o brilho da tela para facilitar a leitura do QR Code.",
  ];
  for (const tip of tips) {
    const lines = wrap(tip, CARD.width, 10);
    write(lines, CARD.x, y, 10, MUTED);
    y += lines.length * 4.6 + 2;
  }

  if (isDemo) {
    write("Ingresso de demonstração, sem valor. O evento e a compra são fictícios.", CARD.x, y + 6, 10, "#b84700", true);
  }
  return doc;
}

export function TicketPDFGenerator({ ticket }: TicketPDFGeneratorProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const generatePDF = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const doc = await buildTicketPDF(ticket);
      doc.save(`ingresso-${ticket.code || ticket.id}.pdf`);
    } catch (error) {
      console.error("Erro ao gerar PDF:", error);
      setFailed(true);
    }
    setBusy(false);
  };

  return (
    <>
      <button type="button" className="btn btn-brand w-100" onClick={generatePDF} disabled={busy}>
        {busy ? <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" /> : <Icon name="file-down" className="me-2" />}
        Baixar PDF
      </button>
      {failed && <p className="alert alert-danger py-2 mb-0" role="alert">Não foi possível gerar o PDF. Tente de novo.</p>}
    </>
  );
}
