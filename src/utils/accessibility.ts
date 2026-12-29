/**
 * Utilitários de acessibilidade
 */

/**
 * Gera um ID único para ARIA labels
 */
export function generateAriaId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Props padrão para elementos acessíveis
 */
export interface AccessibleProps {
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'aria-live'?: 'polite' | 'assertive' | 'off';
  'aria-atomic'?: boolean;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
  'aria-modal'?: boolean;
  role?: string;
  tabIndex?: number;
}

/**
 * Cria props de acessibilidade para botões
 */
export function getButtonA11yProps(label: string, describedBy?: string): AccessibleProps {
  return {
    'aria-label': label,
    ...(describedBy && { 'aria-describedby': describedBy }),
    role: 'button',
    tabIndex: 0,
  };
}

/**
 * Cria props de acessibilidade para formulários
 */
export function getFormFieldA11yProps(
  label: string,
  errorId?: string,
  helpId?: string
): AccessibleProps {
  const describedBy = [errorId, helpId].filter(Boolean).join(' ') || undefined;
  
  return {
    'aria-label': label,
    ...(describedBy && { 'aria-describedby': describedBy }),
    'aria-invalid': Boolean(errorId),
    'aria-required': true,
  };
}

/**
 * Cria props de acessibilidade para modais
 */
export function getModalA11yProps(
  titleId: string,
  descriptionId?: string
): AccessibleProps {
  return {
    role: 'dialog',
    'aria-modal': true,
    'aria-labelledby': titleId,
    ...(descriptionId && { 'aria-describedby': descriptionId }),
  };
}

/**
 * Cria props de acessibilidade para regiões live (atualizações dinâmicas)
 */
export function getLiveRegionProps(
  level: 'polite' | 'assertive' = 'polite',
  atomic = false
): AccessibleProps {
  return {
    'aria-live': level,
    'aria-atomic': atomic,
    role: 'status',
  };
}

/**
 * Verifica se o usuário prefere movimento reduzido
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Verifica se o usuário prefere alto contraste
 */
export function prefersHighContrast(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-contrast: high)').matches;
}

/**
 * Foca em um elemento de forma acessível
 */
export function focusElement(element: HTMLElement | null, options?: FocusOptions): void {
  if (!element) return;
  
  // Verificar se o elemento é focável
  if (element.tabIndex === -1 && !element.hasAttribute('tabindex')) {
    element.setAttribute('tabindex', '-1');
  }
  
  element.focus(options);
  
  // Scroll suave apenas se o usuário não preferir movimento reduzido
  if (!prefersReducedMotion()) {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } else {
    element.scrollIntoView({ block: 'center' });
  }
}

/**
 * Anuncia mudanças para screen readers
 */
export function announceToScreenReader(message: string, level: 'polite' | 'assertive' = 'polite'): void {
  const announcement = document.createElement('div');
  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-live', level);
  announcement.setAttribute('aria-atomic', 'true');
  announcement.className = 'visually-hidden';
  announcement.textContent = message;
  
  document.body.appendChild(announcement);
  
  // Remover após anunciar
  setTimeout(() => {
    document.body.removeChild(announcement);
  }, 1000);
}

