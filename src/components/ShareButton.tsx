"use client";

import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Toast";
import { useState } from "react";

interface ShareButtonProps {
  event: {
    id: string;
    eventName: string;
    description?: string;
    imageUrl?: string;
  };
  url?: string;
}

export function ShareButton({ event, url }: ShareButtonProps) {
  const { success, error } = useToast();
  const [sharing, setSharing] = useState(false);

  const shareUrl = url || (typeof window !== 'undefined' ? `${window.location.origin}/evento/${event.id}` : '');
  const shareText = `Confira este evento: ${event.eventName}`;

  const handleShare = async () => {
    if (navigator.share) {
      setSharing(true);
      try {
        await navigator.share({ title: event.eventName, text: shareText, url: shareUrl });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      } finally {
        setSharing(false);
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      success("Link copiado", "Agora é só colar onde quiser.");
    } catch {
      error("Não deu para copiar", "Copie o endereço direto da barra do navegador.");
    }
  };

  return (
    <button type="button" onClick={handleShare} disabled={sharing} className="btn btn-secondary">
      <Icon name="share-2" size={16} className="me-2" />
      Compartilhar
    </button>
  );
}
