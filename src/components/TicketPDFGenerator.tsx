"use client";

import React from "react";
import jsPDF from "jspdf";
import QRCode from "qrcode";

interface TicketPDFGeneratorProps {
  ticket: {
    id: string;
    eventId: string;
    quantity: number;
    createdAt?: unknown;
    event?: {
      eventName?: string;
      date?: string;
      location?: string;
      organizerName?: string;
      imageUrl?: string;
      instructions?: string;
      ticketType?: string;
    };
    code?: string;
    buyerName?: string;
    buyerEmail?: string;
    __eventDate?: Date | null;
    __status?: string;
    __tooltip?: string;
  };
}

export function TicketPDFGenerator({ ticket }: TicketPDFGeneratorProps) {
  const generatePDF = async () => {
    try {
      // Criar novo documento PDF
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      // Cores profissionais
      const primaryOrange = [255, 122, 0];
      const textPrimary = [52, 58, 64]; // #343A40
      const textSecondary = [108, 117, 125]; // #6C757D
      const successGreen = [25, 135, 84]; // #198754
      const successGreenLight = [40, 167, 69]; // Verde mais claro para degradê
      const borderGray = [200, 200, 200];
      const lightGray = [240, 240, 240]; // Para padrões sutis

      // Configurar fonte
      doc.setFont('helvetica');

      // === CABEÇALHO COM LOGO ===
      // Borda superior laranja (mais grossa)
      doc.setFillColor(primaryOrange[0], primaryOrange[1], primaryOrange[2]);
      doc.rect(0, 0, 210, 10, 'F');
      
      // Logo Tixio com símbolo
      doc.setTextColor(primaryOrange[0], primaryOrange[1], primaryOrange[2]);
      doc.setFontSize(24);
      doc.setFont('helvetica', 'bold');
      
      // Símbolo de ticket ao lado do texto (usando caractere simples)
      doc.setFontSize(20);
      doc.text('■', 20, 22); // Quadrado como símbolo
      
      // Texto TIXIO
      doc.setFontSize(24);
      doc.text('TIXIO', 26, 22);

      // Logo do Organizador (direita) - se disponível
      if (ticket.event?.organizerName) {
        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
        const orgName = ticket.event.organizerName;
        const orgNameWidth = doc.getTextWidth(orgName);
        doc.text(orgName, 210 - 20 - orgNameWidth, 22);
      }

      // Linha de destaque laranja com "quebra" no meio
      doc.setDrawColor(primaryOrange[0], primaryOrange[1], primaryOrange[2]);
      doc.setLineWidth(2);
      const lineY = 28;
      doc.line(20, lineY, 95, lineY); // Linha esquerda
      doc.line(115, lineY, 190, lineY); // Linha direita (quebra no meio)

      // === INSTRUÇÕES RÁPIDAS NO TOPO ===
      let yPos = 38;
      doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'normal');
      
      const quickInstructions = [
        "Chegue com 30 minutos de antecedência.",
        "Tenha seu documento oficial com foto em mãos.",
        "Aumente o brilho da tela do celular para facilitar a leitura."
      ];

      // Adicionar instrução sobre alimentos se houver instruções do evento
      if (ticket.event?.instructions && ticket.event.instructions.toLowerCase().includes('alimento')) {
        quickInstructions.push("Proibida a entrada de alimentos e bebidas.");
      }

      quickInstructions.forEach((instruction, index) => {
        doc.text(instruction, 20, yPos + (index * 6));
      });

      yPos += quickInstructions.length * 6 + 12;

      // === CARTÃO DO INGRESSO (ESTILO PASSAGEM AÉREA) ===
      const cardX = 15;
      const cardY = yPos;
      const cardWidth = 180;
      const cardHeight = 80;
      
      // Padrão geométrico sutil no fundo (marca d'água) - usando retângulos pequenos
      doc.setFillColor(lightGray[0], lightGray[1], lightGray[2]);
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 2; j++) {
          doc.rect(cardX + 25 + (i * 40), cardY + 20 + (j * 30), 6, 6, 'F');
        }
      }
      
      // Retângulo com bordas arredondadas e canto cortado
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
      doc.setLineWidth(0.5);
      
      // Desenhar card com canto superior direito mais arredondado
      doc.roundedRect(cardX, cardY, cardWidth, cardHeight, 5, 5, 'FD');
      
      // Canto cortado no superior direito (simulando picote)
      const cutX = cardX + cardWidth - 15;
      const cutY = cardY;
      doc.setDrawColor(primaryOrange[0], primaryOrange[1], primaryOrange[2]);
      doc.setLineWidth(1);
      // Linha diagonal sutil no canto
      doc.line(cutX, cutY, cutX + 5, cutY + 5);

      // === LADO ESQUERDO (70% - INFORMAÇÕES) ===
      const leftSectionWidth = cardWidth * 0.7;
      const leftX = cardX + 12;
      const qrStartX = cardX + leftSectionWidth + 5; // ~146mm
      const maxTextWidth = qrStartX - leftX - 12; // Largura máxima até o QR Code
      let infoY = cardY + 18;

      // Borda interna na área de texto (esquerda)
      doc.setDrawColor(lightGray[0], lightGray[1], lightGray[2]);
      doc.setLineWidth(0.3);
      doc.roundedRect(leftX - 2, cardY + 10, leftSectionWidth - 5, cardHeight - 15, 3, 3, 'D');

      // Nome do Evento (MAIOR E MAIS GROSSO)
      doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
      doc.setFontSize(20);
      doc.setFont('helvetica', 'bold');
      const eventName = ticket.event?.eventName || "Evento";
      const eventNameLines = doc.splitTextToSize(eventName, maxTextWidth);
      eventNameLines.forEach((line: string, index: number) => {
        doc.text(line, leftX, infoY + (index * 7));
      });
      infoY += eventNameLines.length * 7 + 8; // Espaçamento aumentado

      // Data e Hora (tamanho médio) com símbolo de calendário
      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      const eventDate = ticket.event?.date ? new Date(ticket.event.date) : null;
      const dateStr = eventDate ? eventDate.toLocaleDateString("pt-BR", { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric'
      }) : "—";
      const timeStr = eventDate ? eventDate.toLocaleTimeString("pt-BR", {
        hour: '2-digit',
        minute: '2-digit'
      }) : "—";
      
      // Símbolo de calendário (usando caractere simples)
      doc.setFontSize(10);
      doc.text("◉", leftX, infoY);
      doc.setFontSize(12);
      doc.text(`${dateStr} às ${timeStr}`, leftX + 5, infoY);
      infoY += 8; // Espaçamento aumentado

      // Local (endereço completo) - QUEBRA ANTES DO QR CODE com símbolo
      doc.setFontSize(11);
      const location = ticket.event?.location || "—";
      
      // Símbolo de localização
      doc.setFontSize(9);
      doc.text("●", leftX, infoY);
      doc.setFontSize(11);
      
      const locationLines = doc.splitTextToSize(location, maxTextWidth - 5);
      locationLines.forEach((line: string, index: number) => {
        doc.text(line, leftX + 5, infoY + (index * 6));
      });
      infoY += locationLines.length * 6 + 8; // Espaçamento aumentado

      // Dados do Cliente (rótulos pequenos cinzas + dados negritos)
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
      
      // Titular com símbolo
      if (ticket.buyerName) {
        doc.setFontSize(8);
        doc.text("○", leftX, infoY);
        doc.setFontSize(9);
        doc.text('Titular:', leftX + 5, infoY);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
        doc.text(ticket.buyerName, leftX + 35, infoY);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
        infoY += 7; // Espaçamento aumentado
      }

      // Categoria/Tipo com símbolo
      const ticketType = ticket.event?.ticketType || "Inteira";
      doc.setFontSize(8);
      doc.text("■", leftX, infoY);
      doc.setFontSize(9);
      doc.text('Categoria:', leftX + 5, infoY);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
      doc.text(ticketType, leftX + 35, infoY);
      doc.setFont('helvetica', 'normal');
      infoY += 7; // Espaçamento aumentado

      // Quantidade
      doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
      doc.setFontSize(9);
      doc.text('Quantidade:', leftX, infoY);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
      doc.text(ticket.quantity.toString(), leftX + 38, infoY);

      // Status (etiqueta verde com check)
      const statusY = cardY + 12;
      const statusX = leftX + leftSectionWidth - 55;
      
      // Degradê verde (simulado com dois retângulos sobrepostos)
      doc.setFillColor(successGreen[0], successGreen[1], successGreen[2]);
      doc.roundedRect(statusX, statusY, 45, 9, 2, 2, 'F');
      // Retângulo superior mais claro para simular degradê
      doc.setFillColor(successGreenLight[0], successGreenLight[1], successGreenLight[2]);
      doc.roundedRect(statusX, statusY, 45, 3, 2, 2, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      // Símbolo de check
      doc.setFontSize(9);
      doc.text("✓", statusX + 3, statusY + 6.5);
      doc.setFontSize(10);
      doc.text('VÁLIDO', statusX + 8, statusY + 6.5);

      // === LINHA PONTILHADA DIVISÓRIA (PICOTE) ===
      const dividerX = cardX + leftSectionWidth;
      doc.setDrawColor(primaryOrange[0], primaryOrange[1], primaryOrange[2]);
      doc.setLineWidth(0.5);
      // Desenhar linha pontilhada vertical
      for (let i = 0; i < cardHeight - 10; i += 3) {
        doc.line(dividerX, cardY + 10 + i, dividerX, cardY + 10 + i + 2);
      }

      // === LADO DIREITO (30% - QR CODE) ===
      const rightSectionX = cardX + leftSectionWidth + 5; // ~146mm
      const rightSectionWidth = cardWidth * 0.3 - 5;
      const qrSize = 30;
      const qrX = rightSectionX + 5;
      const qrY = cardY + 15;

      if (ticket.code) {
        try {
          // Criar QR Code
          const canvas = document.createElement('canvas');
          await QRCode.toCanvas(canvas, ticket.code, {
            width: 200,
            margin: 2,
            color: {
              dark: '#000000',
              light: '#FFFFFF'
            },
            errorCorrectionLevel: 'H'
          });

          // Texto acima do QR Code (mais proeminente)
          doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
          doc.setFontSize(10);
          doc.setFont('helvetica', 'bold');
          const qrLabelText = "Apresente na Entrada";
          doc.text(qrLabelText, qrX, qrY - 5);

          // Adicionar QR Code
          doc.addImage(canvas.toDataURL('image/png'), 'PNG', qrX, qrY, qrSize, qrSize);

          // ID do Ingresso abaixo do QR Code (renomeado de "Código de Segurança")
          doc.setFontSize(6);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
          const codeText = ticket.code;
          const codeLines = doc.splitTextToSize(codeText, qrSize);
          codeLines.forEach((line: string, index: number) => {
            doc.text(line, qrX, qrY + qrSize + 5 + (index * 3.5));
          });

          // Texto explicativo do código (renomeado)
          doc.setFontSize(5);
          doc.text("ID do Ingresso", qrX, qrY + qrSize + 5 + (codeLines.length * 3.5) + 2);
        } catch (error) {
          console.error('Erro ao gerar QR Code:', error);
        }
      }

      // === RODAPÉ (JURÍDICO E AJUDA) ===
      const footerY = cardY + cardHeight + 20;
      
      // Linha laranja separadora acima do rodapé
      doc.setDrawColor(primaryOrange[0], primaryOrange[1], primaryOrange[2]);
      doc.setLineWidth(1);
      doc.line(20, footerY - 5, 190, footerY - 5);

      doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');

      const footerTexts = [
        "Política: Este ingresso é pessoal e intransferível.",
        "Reembolso: Cancelamentos aceitos até 48h antes do evento.",
        "Segurança: A revenda deste ingresso por terceiros não autorizados é proibida."
      ];

      footerTexts.forEach((text, index) => {
        const lines = doc.splitTextToSize(text, 170);
        lines.forEach((line: string, lineIndex: number) => {
          doc.text(line, 20, footerY + (index * 5) + (lineIndex * 4));
        });
      });

      // Informações de contato mais visíveis
      const contactY = footerY + footerTexts.length * 5 + 8;
      doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]); // Cinza mais escuro
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text("Suporte:", 20, contactY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(primaryOrange[0], primaryOrange[1], primaryOrange[2]); // Laranja para destacar
      doc.text("suporte@tixio.com", 20 + doc.getTextWidth("Suporte: "), contactY);
      
      doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
      doc.setFontSize(9);
      doc.text("www.tixio.com.br", 20, contactY + 5);

      // Salvar o PDF
      const fileName = `ingresso-${ticket.code || ticket.id}.pdf`;
      doc.save(fileName);

    } catch (error) {
      console.error('Erro ao gerar PDF:', error);
      alert('Erro ao gerar o PDF do ingresso. Tente novamente.');
    }
  };

  return (
    <button 
      className="btn btn-outline-primary btn-sm"
      onClick={generatePDF}
      style={{ 
        background: 'linear-gradient(135deg, #ff7a00 0%, #e96e00 100%)',
        border: 'none',
        color: 'white',
        fontWeight: '600'
      }}
    >
      <svg width="16" height="16" fill="currentColor" className="me-1" viewBox="0 0 24 24">
        <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z" />
      </svg>
      Baixar PDF
    </button>
  );
}
