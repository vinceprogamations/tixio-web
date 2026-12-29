"use client";

import React, { useEffect, useState } from "react";

interface KeyboardShortcut {
  key: string;
  description: string;
  action: () => void;
  category: string;
}

interface KeyboardShortcutsProps {
  shortcuts: KeyboardShortcut[];
  showHelp?: boolean;
}

export function KeyboardShortcuts({ shortcuts, showHelp = true }: KeyboardShortcutsProps) {
  const [showModal, setShowModal] = useState(false);
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      setPressedKeys(prev => new Set([...prev, key]));

      // Check for shortcuts
      shortcuts.forEach(shortcut => {
        const shortcutKeys = shortcut.key.toLowerCase().split('+');
        const isMatch = shortcutKeys.every(shortcutKey => {
          if (shortcutKey === 'ctrl') return e.ctrlKey;
          if (shortcutKey === 'alt') return e.altKey;
          if (shortcutKey === 'shift') return e.shiftKey;
          if (shortcutKey === 'meta') return e.metaKey;
          return shortcutKey === key;
        });

        if (isMatch) {
          e.preventDefault();
          shortcut.action();
        }
      });

      // Global shortcuts
      if (e.ctrlKey && e.key === '/') {
        e.preventDefault();
        setShowModal(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setPressedKeys(prev => {
        const newSet = new Set(prev);
        newSet.delete(e.key.toLowerCase());
        return newSet;
      });
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
    };
  }, [shortcuts]);

  const groupedShortcuts = shortcuts.reduce((acc, shortcut) => {
    if (!acc[shortcut.category]) {
      acc[shortcut.category] = [];
    }
    acc[shortcut.category].push(shortcut);
    return acc;
  }, {} as Record<string, KeyboardShortcut[]>);

  return (
    <>
      {showHelp && (
        <div className="position-fixed bottom-0 end-0 p-3 d-none d-lg-block" style={{ zIndex: 1050, marginRight: 64 }}>
          <button
            className="btn btn-outline-secondary btn-sm"
            onClick={() => setShowModal(true)}
            title="Atalhos de teclado (Ctrl + /)"
          >
            <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
            </svg>
            <span className="ms-1 d-none d-sm-inline">Atalhos</span>
          </button>
        </div>
      )}

      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Atalhos de Teclado</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowModal(false)}
                ></button>
              </div>
              <div className="modal-body">
                {Object.entries(groupedShortcuts).map(([category, categoryShortcuts]) => (
                  <div key={category} className="mb-4">
                    <h6 className="text-muted">{category}</h6>
                    <div className="row g-2">
                      {categoryShortcuts.map((shortcut, index) => (
                        <div key={index} className="col-12 col-md-6">
                          <div className="d-flex justify-content-between align-items-center p-2 border rounded">
                            <span>{shortcut.description}</span>
                            <kbd className="bg-light text-dark">
                              {shortcut.key}
                            </kbd>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Hook para atalhos específicos
export function useKeyboardShortcut(
  key: string,
  action: () => void,
  deps: any[] = []
) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const shortcutKeys = key.toLowerCase().split('+');
      const isMatch = shortcutKeys.every(shortcutKey => {
        if (shortcutKey === 'ctrl') return e.ctrlKey;
        if (shortcutKey === 'alt') return e.altKey;
        if (shortcutKey === 'shift') return e.shiftKey;
        if (shortcutKey === 'meta') return e.metaKey;
        return shortcutKey === e.key.toLowerCase();
      });

      if (isMatch) {
        e.preventDefault();
        action();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [key, ...deps]);
}

// Componente para indicar atalhos visuais
export function ShortcutHint({ shortcut, className = "" }: { shortcut: string; className?: string }) {
  return (
    <kbd className={`bg-light text-dark ${className}`}>
      {shortcut}
    </kbd>
  );
}
