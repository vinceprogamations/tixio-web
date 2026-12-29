/**
 * Hook para Pull-to-Refresh
 * Implementa o gesto de "puxar para baixo" para atualizar conteúdo
 * 
 * Exemplo de uso:
 * ```tsx
 * const { pullToRefreshRef } = usePullToRefresh({
 *   onRefresh: async () => {
 *     await refreshEvents();
 *   },
 *   threshold: 80, // pixels para ativar
 * });
 * 
 * return <div ref={pullToRefreshRef}>...</div>;
 * ```
 */

import { useRef, useEffect, useCallback, RefObject } from 'react';

interface UsePullToRefreshOptions {
  onRefresh: () => Promise<void> | void;
  threshold?: number; // Pixels para ativar (padrão: 80)
  disabled?: boolean;
}

export function usePullToRefresh({
  onRefresh,
  threshold = 80,
  disabled = false,
}: UsePullToRefreshOptions): { pullToRefreshRef: RefObject<HTMLDivElement | null> } {
  const containerRef = useRef<HTMLDivElement>(null);
  const startY = useRef<number>(0);
  const currentY = useRef<number>(0);
  const isPulling = useRef<boolean>(false);
  const isRefreshing = useRef<boolean>(false);

  const handleTouchStart = useCallback(
    (e: TouchEvent) => {
      if (disabled || isRefreshing.current) return;
      
      const container = containerRef.current;
      if (!container) return;

      // Só ativa se estiver no topo da página
      if (container.scrollTop > 0) return;

      startY.current = e.touches[0].clientY;
      isPulling.current = true;
    },
    [disabled]
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!isPulling.current || isRefreshing.current) return;

      currentY.current = e.touches[0].clientY;
      const pullDistance = currentY.current - startY.current;

      // Só permite puxar para baixo
      if (pullDistance > 0 && pullDistance < threshold * 2) {
        e.preventDefault(); // Previne scroll padrão
        const container = containerRef.current;
        if (container) {
          // Adiciona indicador visual
          container.style.transform = `translateY(${Math.min(pullDistance, threshold)}px)`;
        }
      }
    },
    [threshold]
  );

  const handleTouchEnd = useCallback(async () => {
    if (!isPulling.current) return;

    const container = containerRef.current;
    if (!container) return;

    const pullDistance = currentY.current - startY.current;

    // Reset visual
    container.style.transform = '';

    if (pullDistance >= threshold && !isRefreshing.current) {
      isRefreshing.current = true;
      
      // Adiciona classe de loading (opcional)
      container.classList.add('pull-to-refresh-loading');
      
      try {
        await onRefresh();
      } finally {
        isRefreshing.current = false;
        container.classList.remove('pull-to-refresh-loading');
      }
    }

    isPulling.current = false;
    startY.current = 0;
    currentY.current = 0;
  }, [threshold, onRefresh]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || disabled) return;

    container.addEventListener('touchstart', handleTouchStart, { passive: false });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd);

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
    };
  }, [handleTouchStart, handleTouchMove, handleTouchEnd, disabled]);

  return { pullToRefreshRef: containerRef };
}

