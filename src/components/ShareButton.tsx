"use client";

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
  const [sharing, setSharing] = useState(false);

  const shareUrl = url || (typeof window !== 'undefined' ? `${window.location.origin}/evento/${event.id}` : '');
  const shareText = `Confira este evento: ${event.eventName}`;

  const handleShare = async () => {
    setSharing(true);
    
    // Tentar usar Web Share API (nativo)
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: event.eventName,
          text: shareText,
          url: shareUrl,
        });
        setSharing(false);
        return;
      } catch (err) {
        // Usuário cancelou ou erro
        if ((err as Error).name !== 'AbortError') {
          console.error('Erro ao compartilhar:', err);
        }
      }
    }

    // Fallback: copiar para clipboard
    try {
      await navigator.clipboard.writeText(shareUrl);
      alert('Link copiado para a área de transferência!');
    } catch (err) {
      console.error('Erro ao copiar:', err);
      // Fallback final: abrir modal com opções
      const shareModal = document.getElementById('share-modal');
      if (shareModal) {
        (shareModal as any).style.display = 'block';
      }
    }
    
    setSharing(false);
  };

  return (
    <>
      <button
        onClick={handleShare}
        disabled={sharing}
        className="btn btn-outline-secondary"
        title="Compartilhar evento"
        style={{
          borderRadius: "8px",
          transition: "all 0.2s ease"
        }}
      >
        <i className={`fas fa-share-alt me-2 ${sharing ? 'fa-spin' : ''}`}></i>
        {sharing ? 'Compartilhando...' : 'Compartilhar'}
      </button>

      {/* Modal de compartilhamento (fallback) */}
      <div id="share-modal" className="modal" style={{ display: 'none' }}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">Compartilhar Evento</h5>
              <button
                type="button"
                className="btn-close"
                onClick={() => {
                  const modal = document.getElementById('share-modal');
                  if (modal) (modal as any).style.display = 'none';
                }}
              ></button>
            </div>
            <div className="modal-body">
              <div className="d-flex flex-column gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-success"
                >
                  <i className="fab fa-whatsapp me-2"></i>
                  WhatsApp
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  <i className="fab fa-facebook me-2"></i>
                  Facebook
                </a>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-info"
                >
                  <i className="fab fa-twitter me-2"></i>
                  Twitter
                </a>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(shareUrl);
                      alert('Link copiado!');
                    } catch (err) {
                      console.error('Erro ao copiar:', err);
                    }
                  }}
                  className="btn btn-outline-secondary"
                >
                  <i className="fas fa-copy me-2"></i>
                  Copiar Link
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

