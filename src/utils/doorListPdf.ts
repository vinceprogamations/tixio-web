import jsPDF from "jspdf";
import { formatEventDate } from "@/utils/dateUtils";

export interface DoorListEntry {
  buyerName: string;
  code: string;
  quantity: number;
  checkedIn: boolean;
}

const ORANGE = "#ff7a00";
const INK = "#343a40";
const MUTED = "#5a6268";
const LEFT = 14;
const RIGHT = 196;
const ROW = 9;
const BOTTOM = 280;
const COLUMNS = { check: 14, name: 24, code: 112, quantity: 196 };

/** Lista de porta em A4: quem comprou, em ordem alfabética, com espaço para marcar a entrada. */
export function createDoorListPdf(event: { name: string; date?: string; location?: string }, entries: DoorListEntry[]) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const write = (text: string, x: number, y: number, size: number, color = INK, bold = false, align: "left" | "right" = "left") => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color);
    doc.text(text, x, y, { align });
  };
  const fit = (text: string, width: number, size: number, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    if (doc.getTextWidth(text) <= width) return text;
    let short = text;
    while (short && doc.getTextWidth(`${short}...`) > width) short = short.slice(0, -1);
    return `${short.trimEnd()}...`;
  };
  const tableHeader = (y: number) => {
    doc.setFillColor("#fff1e3");
    doc.rect(LEFT, y - 6, RIGHT - LEFT, 9, "F");
    write("Nome", COLUMNS.name, y, 9, INK, true);
    write("Código do ingresso", COLUMNS.code, y, 9, INK, true);
    write("Qtd.", COLUMNS.quantity - 2, y, 9, INK, true, "right");
    return y + ROW;
  };

  const sorted = [...entries].sort((a, b) => a.buyerName.localeCompare(b.buyerName, "pt-BR"));
  const people = sorted.reduce((sum, entry) => sum + entry.quantity, 0);
  const inside = sorted.filter((entry) => entry.checkedIn).reduce((sum, entry) => sum + entry.quantity, 0);

  doc.setFillColor(ORANGE);
  doc.rect(0, 0, 210, 20, "F");
  write("Tixio", LEFT, 13, 18, "#ffffff", true);
  write("Lista de porta", RIGHT, 13, 12, "#ffffff", false, "right");
  write(fit(event.name, RIGHT - LEFT, 16, true), LEFT, 32, 16, INK, true);
  const details = [event.date && formatEventDate(event.date), event.location].filter(Boolean).join("  |  ");
  write(fit(details, RIGHT - LEFT, 10), LEFT, 39, 10, MUTED);
  write(`${people} ${people === 1 ? "ingresso" : "ingressos"}, ${inside} já ${inside === 1 ? "validado" : "validados"}`, LEFT, 45, 10, MUTED);

  let y = tableHeader(56);
  for (const entry of sorted) {
    if (y > BOTTOM) {
      doc.addPage();
      y = tableHeader(20);
    }
    doc.setDrawColor(MUTED);
    doc.setLineWidth(0.3);
    doc.rect(COLUMNS.check + 1, y - 4, 5, 5);
    if (entry.checkedIn) {
      doc.setDrawColor(ORANGE);
      doc.setLineWidth(0.8);
      doc.lines([[1.3, 1.4], [2.4, -3]], COLUMNS.check + 1.7, y - 1.6);
    }
    write(fit(entry.buyerName, COLUMNS.code - COLUMNS.name - 4, 10), COLUMNS.name, y, 10);
    write(fit(entry.code, 70, 8), COLUMNS.code, y, 8, MUTED);
    write(String(entry.quantity), COLUMNS.quantity - 2, y, 10, INK, true, "right");
    doc.setDrawColor("#e8ddd2");
    doc.setLineWidth(0.2);
    doc.line(LEFT, y + 3, RIGHT, y + 3);
    y += ROW;
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    write(`Página ${page} de ${pages}`, RIGHT, 290, 8, MUTED, false, "right");
  }
  return doc;
}
