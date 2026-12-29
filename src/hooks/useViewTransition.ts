/**
 * Hook para View Transitions API
 * Permite transições fluidas entre páginas (estilo app nativo)
 * 
 * Exemplo de uso:
 * ```tsx
 * const { startViewTransition } = useViewTransition();
 * 
 * const handleClick = () => {
 *   startViewTransition(() => {
 *     router.push('/evento/123');
 *   });
 * };
 * ```
 */

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

export function useViewTransition() {
  const router = useRouter();

  /**
   * Verifica se o navegador suporta View Transitions API
   */
  const supportsViewTransition = useCallback((): boolean => {
    if (typeof document === 'undefined') return false;
    return 'startViewTransition' in document;
  }, []);

  /**
   * Inicia uma transição de view
   * Se não suportado, executa a função normalmente
   */
  const startViewTransition = useCallback(
    (callback: () => void) => {
      if (supportsViewTransition()) {
        (document as any).startViewTransition(() => {
          callback();
        });
      } else {
        callback();
      }
    },
    [supportsViewTransition]
  );

  /**
   * Navega com transição de view
   */
  const navigateWithTransition = useCallback(
    (path: string) => {
      startViewTransition(() => {
        router.push(path);
      });
    },
    [router, startViewTransition]
  );

  return {
    supportsViewTransition: supportsViewTransition(),
    startViewTransition,
    navigateWithTransition,
  };
}

