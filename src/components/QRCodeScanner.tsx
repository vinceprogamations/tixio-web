"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

interface QRCodeScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onScanError?: (error: string) => void;
  onClose: () => void;
  fps?: number;
}

export function QRCodeScanner({ onScanSuccess, onScanError, onClose, fps = 10 }: QRCodeScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  useEffect(() => {
    let isMounted = true;
    let scannerInstance: Html5Qrcode | null = null;

    const startScanning = async () => {
      try {
        // Verificar permissão de câmera
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        stream.getTracks().forEach(track => track.stop()); // Parar imediatamente para liberar
        
        if (!isMounted) return;
        setHasPermission(true);

        scannerInstance = new Html5Qrcode("qr-reader");
        scannerRef.current = scannerInstance;

        await scannerInstance.start(
          { facingMode: "environment" },
          {
            fps,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1.0,
          },
          async (decodedText) => {
            // Sucesso - parar scanner ANTES de chamar callback
            if (scannerInstance && isMounted) {
              try {
                await scannerInstance.stop();
                await scannerInstance.clear();
                setIsScanning(false);
                // Pequeno delay para garantir que o scanner foi limpo
                setTimeout(() => {
                  if (isMounted) {
                    onScanSuccess(decodedText);
                  }
                }, 100);
              } catch (stopError) {
                console.error("Erro ao parar scanner:", stopError);
                // Mesmo com erro, chamar callback
                setIsScanning(false);
                if (isMounted) {
                  onScanSuccess(decodedText);
                }
              }
            }
          },
          (errorMessage) => {
            // Ignorar erros de leitura (são normais enquanto procura)
            if (errorMessage && !errorMessage.includes("NotFoundException") && isMounted) {
              setError(errorMessage);
              if (onScanError) {
                onScanError(errorMessage);
              }
            }
          }
        );

        if (isMounted) {
          setIsScanning(true);
          setError(null);
        }
      } catch (err: any) {
        console.error("Erro ao iniciar scanner:", err);
        if (isMounted) {
          setHasPermission(false);
          setError(err.message || "Erro ao acessar a câmera");
          if (onScanError) {
            onScanError(err.message || "Erro ao acessar a câmera");
          }
        }
      }
    };

    startScanning();

    return () => {
      isMounted = false;
      const cleanup = async () => {
        if (scannerRef.current) {
          try {
            // Verificar se está escaneando antes de parar
            const state = scannerRef.current.getState();
            if (state === 2) { // STATE_SCANNING = 2
              await scannerRef.current.stop();
            }
            await scannerRef.current.clear();
          } catch (cleanupError: any) {
            // Ignorar erros de limpeza (pode já estar limpo)
            if (!cleanupError.message?.includes("Cannot clear while scan is ongoing")) {
              console.error("Erro ao limpar scanner:", cleanupError);
            }
          }
          scannerRef.current = null;
        }
      };
      cleanup();
    };
  }, [fps, onScanSuccess, onScanError]);

  if (hasPermission === false) {
    return (
      <div className="modal show d-block" style={{ backgroundColor: "rgba(0,0,0,0.8)" }}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content" style={{ borderRadius: "24px", border: "none" }}>
            <div className="modal-body text-center p-5">
              <i className="fas fa-camera-slash fa-3x text-danger mb-3"></i>
              <h5 className="mb-3">Permissão de Câmera Negada</h5>
              <p className="text-muted mb-4">
                Para escanear QR Codes, precisamos de acesso à sua câmera.
                Por favor, permita o acesso nas configurações do navegador.
              </p>
              <button
                className="btn btn-primary"
                onClick={onClose}
                style={{
                  borderRadius: "12px",
                  padding: "12px 24px",
                  fontWeight: "600"
                }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal show d-block" style={{ backgroundColor: "rgba(0,0,0,0.95)" }}>
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div className="modal-content" style={{ borderRadius: "24px", border: "none", overflow: "hidden" }}>
          <div className="modal-header border-0 pb-0" style={{ background: "#1d1d1f" }}>
            <h5 className="modal-title text-white">
              <i className="fas fa-qrcode me-2"></i>
              Escanear QR Code
            </h5>
            <button
              type="button"
              className="btn-close btn-close-white"
              onClick={async () => {
                // Parar scanner antes de fechar
                if (scannerRef.current) {
                  try {
                    const state = scannerRef.current.getState();
                    if (state === 2) { // STATE_SCANNING = 2
                      await scannerRef.current.stop();
                    }
                    await scannerRef.current.clear();
                  } catch (err: any) {
                    console.error("Erro ao fechar scanner:", err);
                  }
                }
                onClose();
              }}
              aria-label="Fechar"
            ></button>
          </div>
          <div className="modal-body p-0" style={{ background: "#000", position: "relative" }}>
            <div
              id="qr-reader"
              style={{
                width: "100%",
                minHeight: "400px",
                position: "relative"
              }}
            ></div>
            {error && (
              <div className="position-absolute top-0 start-0 w-100 p-3" style={{ background: "rgba(220, 53, 69, 0.9)" }}>
                <small className="text-white">{error}</small>
              </div>
            )}
            <div className="position-absolute bottom-0 start-0 w-100 p-4 text-center" style={{ background: "linear-gradient(to top, rgba(0,0,0,0.8), transparent)" }}>
              <p className="text-white mb-0 small">
                <i className="fas fa-info-circle me-2"></i>
                Posicione o QR Code dentro da área destacada
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

