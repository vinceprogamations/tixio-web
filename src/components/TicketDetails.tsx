"use client";

import { formatEventDate } from "@/utils/dateUtils";
import React, { useState } from "react";
import QRCode from "qrcode";
import { TicketPDFGenerator } from "./TicketPDFGenerator";
import { AddToCalendar } from "./AddToCalendar";

interface TicketDetailsProps {
  ticket: {
    id: string;
    eventId: string;
    quantity: number;
    createdAt?: any;
    event?: any;
    code?: string;
    __eventDate?: Date | null;
    __status?: string;
    __tooltip?: string;
  };
  onClose: () => void;
}

export function TicketDetails({ ticket, onClose }: TicketDetailsProps) {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [isGeneratingQR, setIsGeneratingQR] = useState(false);
  const [showCode, setShowCode] = useState(false);

  const generateQRCode = async () => {
    if (!ticket.code) return;
    
    setIsGeneratingQR(true);
    try {
      // Criar canvas para o QR Code
      const canvas = document.createElement('canvas');
      await QRCode.toCanvas(canvas, ticket.code, {
        width: 300,
        margin: 2,
        color: {
          dark: '#ff7a00', // Cor laranja da marca
          light: '#FFFFFF'
        },
        errorCorrectionLevel: 'H' // Alta correção de erro para suportar imagem central
      });

      // Adicionar logo/imagem central no QR Code
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Criar imagem do logo (pode ser uma URL ou base64)
        const logoImg = new Image();
        logoImg.crossOrigin = 'anonymous';
        
        // Usar logo do evento ou logo padrão da Tixio
        const logoUrl = ticket.event?.imageUrl || '/favicon.ico'; // Fallback para favicon se não houver logo do evento
        
        logoImg.onload = () => {
          // Tamanho do logo (20% do QR Code)
          const logoSize = canvas.width * 0.2;
          const logoX = (canvas.width - logoSize) / 2;
          const logoY = (canvas.height - logoSize) / 2;
          
          // Desenhar fundo branco para o logo
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(logoX - 5, logoY - 5, logoSize + 10, logoSize + 10);
          
          // Desenhar o logo
          ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
          
          // Converter para data URL
          setQrCodeUrl(canvas.toDataURL('image/png'));
          setIsGeneratingQR(false);
        };
        
        logoImg.onerror = () => {
          // Se não conseguir carregar o logo, usar QR Code sem logo
          setQrCodeUrl(canvas.toDataURL('image/png'));
          setIsGeneratingQR(false);
        };
        
        logoImg.src = logoUrl;
      } else {
        // Fallback: QR Code simples
        const url = await QRCode.toDataURL(ticket.code, {
          width: 200,
          margin: 2,
          color: {
            dark: '#ff7a00',
            light: '#FFFFFF'
          }
        });
        setQrCodeUrl(url);
        setIsGeneratingQR(false);
      }
    } catch (error) {
      console.error('Erro ao gerar QR Code:', error);
      setIsGeneratingQR(false);
    }
  };

  const downloadQRCode = () => {
    if (!qrCodeUrl) return;
    
    const link = document.createElement('a');
    link.href = qrCodeUrl;
    link.download = `ingresso-${ticket.code}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };


  React.useEffect(() => {
    if (ticket.code && !qrCodeUrl) {
      generateQRCode();
    }
  }, [ticket.code]);

  return (
    <div className="modal fade show d-block fade-in" style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
      <div className="modal-dialog modal-lg modal-dialog-centered">
        <div className="modal-content shadow-lg slide-in" style={{ borderRadius: "16px", border: "none" }}>
          <div className="modal-header border-0 pb-0" style={{ background: "linear-gradient(135deg, #ff7a00 0%, #e96e00 100%)", borderRadius: "16px 16px 0 0" }}>
            <h5 className="modal-title text-white fw-bold">
              <i className="fas fa-ticket-alt me-2"></i>
              Detalhes do Ingresso
            </h5>
            <button 
              type="button" 
              className="btn-close btn-close-white" 
              onClick={onClose}
              style={{ filter: "invert(1)" }}
            ></button>
          </div>
          <div className="modal-body">
            <div className="row">
              <div className="col-md-8">
                <div className="card border-0">
                  <div className="card-body">
                    <h6 className="card-title text-primary">
                      {ticket.event?.organizerName || ticket.event?.eventName || "Evento"}
                    </h6>
                    <div className="row mb-3">
                      <div className="col-sm-4">
                        <strong>Local:</strong><br />
                        <span className="text-muted">{ticket.event?.location || "—"}</span>
                      </div>
                      <div className="col-sm-4">
                        <strong>Data:</strong><br />
                        <span className="text-muted">
                          {formatEventDate(ticket.event?.date)}
                        </span>
                      </div>
                      <div className="col-sm-4">
                        <strong>Quantidade:</strong><br />
                        <span className="text-muted">{ticket.quantity}</span>
                      </div>
                    </div>
                    <div className="row mb-3">
                      <div className="col-sm-6">
                        <strong>Código do Ingresso:</strong><br />
                        {ticket.code ? (
                          <div className="input-group input-group-sm" style={{ maxWidth: 280 }}>
                            <input
                              type={showCode ? "text" : "password"}
                              className="form-control form-control-sm"
                              value={ticket.code}
                              readOnly
                              aria-label="Código do ingresso"
                            />
                            <button
                              className="btn btn-outline-secondary btn-sm"
                              type="button"
                              onClick={() => setShowCode((v) => !v)}
                              title={showCode ? "Ocultar código" : "Mostrar código"}
                              aria-label={showCode ? "Ocultar código" : "Mostrar código"}
                            >
                              <i className={`fas fa-eye${showCode ? "-slash" : ""}`}></i>
                            </button>
                          </div>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </div>
                      <div className="col-sm-6">
                        <strong>Status:</strong><br />
                        {ticket.__status === "active" && (
                          <span className="badge text-bg-success">Ativo</span>
                        )}
                        {ticket.__status === "soon" && (
                          <span className="badge text-bg-warning">Próximo</span>
                        )}
                        {ticket.__status === "past" && (
                          <span className="badge text-bg-danger">Encerrado</span>
                        )}
                      </div>
                    </div>
                    {ticket.event?.description && (
                      <div className="mb-3">
                        <strong>Descrição:</strong><br />
                        <span className="text-muted">{ticket.event.description}</span>
                      </div>
                    )}
                    {(ticket.__status === "active" || ticket.__status === "soon") && ticket.event?.date && (
                      <div className="mb-3 p-3 rounded" style={{ 
                        background: "linear-gradient(135deg, rgba(255, 122, 0, 0.05) 0%, rgba(255, 193, 7, 0.05) 100%)",
                        border: "1px solid rgba(255, 122, 0, 0.15)"
                      }}>
                        <strong className="d-block mb-3" style={{ color: "#343a40" }}>
                          <i className="fas fa-calendar-plus me-2" style={{ color: "#ff7a00" }}></i>
                          Adicionar ao Calendário
                        </strong>
                        <AddToCalendar
                          eventName={ticket.event?.eventName || ticket.event?.organizerName || "Evento"}
                          date={ticket.event.date}
                          location={ticket.event.location || ""}
                          description={ticket.event.description || ""}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="card border-0 shadow-sm" style={{ 
                  background: "linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%)",
                  borderRadius: "12px"
                }}>
                  <div className="card-body text-center p-4">
                    <h6 className="card-title fw-bold mb-3" style={{ color: "#343a40" }}>
                      <i className="fas fa-qrcode me-2" style={{ color: "#ff7a00" }}></i>
                      QR Code
                    </h6>
                    {isGeneratingQR ? (
                      <div className="d-flex flex-column justify-content-center align-items-center" style={{ height: '200px' }}>
                        <div className="spinner-border text-warning mb-2" role="status" style={{ width: "3rem", height: "3rem" }}>
                          <span className="visually-hidden">Gerando...</span>
                        </div>
                        <span className="text-muted small">Gerando QR Code...</span>
                      </div>
                    ) : qrCodeUrl ? (
                      <div className="mb-4">
                        <div className="p-3 rounded d-inline-block" style={{ 
                          background: "#fff",
                          border: "2px solid #dee2e6",
                          boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
                        }}>
                          <img 
                            src={qrCodeUrl} 
                            alt="QR Code" 
                            className="img-fluid" 
                            style={{ maxWidth: '180px', height: 'auto' }} 
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="text-muted py-4">
                        <i className="fas fa-exclamation-circle mb-2 d-block" style={{ fontSize: "2rem" }}></i>
                        QR Code não disponível
                      </div>
                    )}
                    <div className="d-grid gap-2">
                      <button 
                        className="btn btn-outline-primary btn-sm fade-in"
                        onClick={downloadQRCode}
                        disabled={!qrCodeUrl}
                        style={{ 
                          animationDelay: '0.2s',
                          borderRadius: "6px",
                          transition: "all 0.2s ease"
                        }}
                        onMouseEnter={(e) => {
                          if (!e.currentTarget.disabled) {
                            e.currentTarget.style.transform = "translateY(-2px)";
                            e.currentTarget.style.boxShadow = "0 4px 8px rgba(13,110,253,0.2)";
                          }
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = "translateY(0)";
                          e.currentTarget.style.boxShadow = "none";
                        }}
                      >
                        <i className="fas fa-download me-2"></i>
                        Baixar QR Code
                      </button>
                      <TicketPDFGenerator ticket={ticket} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="modal-footer border-0">
            <button 
              type="button" 
              className="btn btn-warning fw-semibold w-100" 
              onClick={onClose}
              style={{ 
                borderRadius: "8px", 
                padding: "0.75rem",
                background: "linear-gradient(135deg, #ff7a00 0%, #e96e00 100%)",
                border: "none",
                color: "#fff"
              }}
            >
              <i className="fas fa-check me-2"></i>
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
