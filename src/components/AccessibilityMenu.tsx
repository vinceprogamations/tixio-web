"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";

export function AccessibilityMenu() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [fontSize, setFontSize] = useState(100); // 100% = tamanho padrão
  const [highContrast, setHighContrast] = useState(false);
  
  // Esconder botão na home page (não tapa conteúdo importante)
  const hideOnHome = pathname === '/';

  useEffect(() => {
    // Carregar preferências salvas
    const savedFontSize = localStorage.getItem('accessibility-fontSize');
    const savedContrast = localStorage.getItem('accessibility-highContrast');
    
    if (savedFontSize) {
      setFontSize(Number(savedFontSize));
      applyFontSize(Number(savedFontSize));
    }
    
    if (savedContrast === 'true') {
      setHighContrast(true);
      document.documentElement.setAttribute('data-high-contrast', 'true');
    }
  }, []);

  const applyFontSize = (size: number) => {
    document.documentElement.style.fontSize = `${size}%`;
    localStorage.setItem('accessibility-fontSize', size.toString());
  };

  const increaseFont = () => {
    const newSize = Math.min(fontSize + 10, 150); // Máximo 150%
    setFontSize(newSize);
    applyFontSize(newSize);
  };

  const decreaseFont = () => {
    const newSize = Math.max(fontSize - 10, 80); // Mínimo 80%
    setFontSize(newSize);
    applyFontSize(newSize);
  };

  const resetFont = () => {
    setFontSize(100);
    applyFontSize(100);
  };

  const toggleHighContrast = () => {
    const newValue = !highContrast;
    setHighContrast(newValue);
    
    if (newValue) {
      document.documentElement.setAttribute('data-high-contrast', 'true');
      localStorage.setItem('accessibility-highContrast', 'true');
    } else {
      document.documentElement.removeAttribute('data-high-contrast');
      localStorage.setItem('accessibility-highContrast', 'false');
    }
  };

  // Não renderizar na home page
  if (hideOnHome) {
    return null;
  }

  return (
    <>
      {/* Botão Flutuante de Acessibilidade - Movido para não tapar conteúdo */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="btn btn-primary"
        style={{
          position: 'fixed',
          bottom: 'calc(80px + env(safe-area-inset-bottom, 0px) + 20px)', // Acima da bottom bar com safe area
          right: '20px',
          width: '48px',
          height: '48px',
          borderRadius: '50%',
          zIndex: 998, // Abaixo da bottom bar (1000) e abaixo de outros elementos
          boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: 'none',
          background: 'rgba(255, 122, 0, 0.9)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          color: 'white',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
        className="accessibility-button"
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'scale(1.05)';
          e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.3)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'scale(1)';
          e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.2)';
        }}
        aria-label="Menu de Acessibilidade"
        aria-expanded={isOpen}
        title="Acessibilidade"
      >
        <i className="fas fa-universal-access" style={{ fontSize: '20px' }}></i>
      </button>

      {/* Menu de Acessibilidade */}
      {isOpen && (
        <>
          {/* Overlay para fechar ao clicar fora */}
          <div
            onClick={() => setIsOpen(false)}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0,0,0,0.3)',
              zIndex: 9998,
            }}
            aria-hidden="true"
          />
          
          {/* Painel de Opções */}
          <div
            style={{
              position: 'fixed',
              bottom: 'calc(80px + 90px)', // Acima da bottom bar + espaço do botão
              right: '20px',
              background: 'white',
              borderRadius: '12px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
              padding: '20px',
              minWidth: '280px',
              zIndex: 999, // Abaixo da bottom bar
              border: '1px solid #e0e0e0',
            }}
            role="dialog"
            aria-label="Opções de Acessibilidade"
          >
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="mb-0 fw-bold">
                <i className="fas fa-universal-access me-2"></i>
                Acessibilidade
              </h6>
              <button
                onClick={() => setIsOpen(false)}
                className="btn btn-sm btn-link p-0"
                aria-label="Fechar menu de acessibilidade"
                style={{ minWidth: 'auto' }}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="d-flex flex-column gap-3">
              {/* Tamanho da Fonte */}
              <div>
                <label className="form-label fw-semibold mb-2">
                  <i className="fas fa-text-height me-2"></i>
                  Tamanho da Fonte
                </label>
                <div className="d-flex align-items-center gap-2">
                  <button
                    onClick={decreaseFont}
                    className="btn btn-sm btn-outline-secondary"
                    aria-label="Diminuir tamanho da fonte"
                    disabled={fontSize <= 80}
                  >
                    <i className="fas fa-minus"></i>
                  </button>
                  <span className="flex-grow-1 text-center fw-bold">
                    {fontSize}%
                  </span>
                  <button
                    onClick={increaseFont}
                    className="btn btn-sm btn-outline-secondary"
                    aria-label="Aumentar tamanho da fonte"
                    disabled={fontSize >= 150}
                  >
                    <i className="fas fa-plus"></i>
                  </button>
                  <button
                    onClick={resetFont}
                    className="btn btn-sm btn-outline-primary"
                    aria-label="Resetar tamanho da fonte"
                    title="Voltar ao tamanho padrão"
                  >
                    <i className="fas fa-undo"></i>
                  </button>
                </div>
              </div>

              {/* Alto Contraste */}
              <div>
                <label className="form-label fw-semibold mb-2">
                  <i className="fas fa-adjust me-2"></i>
                  Alto Contraste
                </label>
                <div className="form-check form-switch">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    checked={highContrast}
                    onChange={toggleHighContrast}
                    id="highContrastToggle"
                    style={{ cursor: 'pointer' }}
                  />
                  <label
                    className="form-check-label"
                    htmlFor="highContrastToggle"
                    style={{ cursor: 'pointer' }}
                  >
                    {highContrast ? 'Ativado' : 'Desativado'}
                  </label>
                </div>
              </div>

              {/* Link para conteúdo principal */}
              <div>
                <a
                  href="#main-content"
                  className="btn btn-outline-primary w-100"
                  onClick={() => setIsOpen(false)}
                  style={{ textDecoration: 'none' }}
                >
                  <i className="fas fa-arrow-down me-2"></i>
                  Pular para o conteúdo principal
                </a>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}

