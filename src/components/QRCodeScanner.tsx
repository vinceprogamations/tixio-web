"use client";

import { Icon } from "@/components/Icon";
import { ModalDialog } from "@/components/ModalDialog";
import { useEffect, useRef, useState } from "react";

interface QRCodeScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onClose: () => void;
}

const FPS = 10;

/** Lê um QR Code com a câmera e devolve o texto uma única vez. */
export function QRCodeScanner({ onScanSuccess, onClose }: QRCodeScannerProps) {
  const [denied, setDenied] = useState(false);
  const onSuccess = useRef(onScanSuccess);
  useEffect(() => {
    onSuccess.current = onScanSuccess;
  });

  useEffect(() => {
    let active = true;
    let release = () => {};

    async function start() {
      // O leitor é pesado: só chega ao celular quando a câmera é aberta
      const { Html5Qrcode } = await import("html5-qrcode");
      if (!active) return;
      const scanner = new Html5Qrcode("qr-reader");
      await scanner.start(
        { facingMode: "environment" },
        { fps: FPS, qrbox: (width, height) => ({ width: Math.min(width, height) * 0.7, height: Math.min(width, height) * 0.7 }) },
        (text) => {
          if (!active) return;
          active = false;
          release();
          onSuccess.current(text);
        },
        () => {}, // chamado a cada quadro sem QR Code
      );
      release = () => {
        scanner.stop().then(() => scanner.clear()).catch((error) => console.error("Erro ao desligar a câmera:", error));
      };
      // Fechou enquanto a câmera ligava: sem isto ela continuaria acesa
      if (!active) release();
    }

    start().catch((error) => {
      console.error("Erro ao abrir a câmera:", error);
      if (active) setDenied(true);
    });

    return () => {
      if (active) release();
      active = false;
    };
  }, []);

  return (
    <ModalDialog labelledBy="leitor-titulo" onClose={onClose}>
      <div className="d-flex align-items-center justify-content-between p-3">
        <h2 id="leitor-titulo" className="tx-section-title mb-0"><Icon name="qr-code" size={20} />Escanear QR Code</h2>
        <button type="button" className="btn-close" onClick={onClose} aria-label="Fechar" />
      </div>
      {denied ? (
        <div className="text-center p-4" role="alert">
          <Icon name="camera-off" size={32} className="text-danger mb-3" />
          <p className="fw-semibold mb-1">Não conseguimos usar a câmera</p>
          <p className="text-muted mb-4">Permita o acesso nas configurações do navegador ou digite o código do ingresso.</p>
          <button type="button" className="btn btn-brand" onClick={onClose}>Digitar o código</button>
        </div>
      ) : (
        <>
          <div id="qr-reader" style={{ minHeight: 280, background: "#000" }} />
          <p className="text-center text-muted small m-0 p-3">Posicione o QR Code dentro da área destacada</p>
        </>
      )}
    </ModalDialog>
  );
}
