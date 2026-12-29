/**
 * Haptic Feedback Utility
 * Fornece feedback tátil (vibração) para melhorar a experiência mobile
 * Segue padrões Apple/Google para feedback sutil e não intrusivo
 */

export type HapticType = 'success' | 'error' | 'warning' | 'light' | 'medium' | 'heavy' | 'selection';

/**
 * Verifica se o dispositivo suporta haptic feedback
 */
export function supportsHaptic(): boolean {
  return typeof navigator !== 'undefined' && 'vibrate' in navigator;
}

/**
 * Executa feedback haptic baseado no tipo
 * 
 * @param type - Tipo de feedback (success, error, warning, light, medium, heavy, selection)
 */
export function haptic(type: HapticType = 'light'): void {
  if (!supportsHaptic()) return;

  const patterns: Record<HapticType, number | number[]> = {
    // Sucesso: vibração curta e única
    success: 10,
    // Erro: vibração dupla rápida
    error: [10, 50, 10],
    // Aviso: vibração média
    warning: 20,
    // Leve: vibração muito curta (para seleção de itens)
    light: 5,
    // Média: vibração padrão
    medium: 15,
    // Pesada: vibração mais longa (para ações importantes)
    heavy: 30,
    // Seleção: vibração muito leve (para mudanças de estado)
    selection: 3,
  };

  const pattern = patterns[type];
  navigator.vibrate(pattern);
}

/**
 * Feedback haptic para ações de sucesso
 * Ex: Compra aprovada, check-in bem-sucedido
 */
export function hapticSuccess(): void {
  haptic('success');
}

/**
 * Feedback haptic para erros
 * Ex: Senha incorreta, validação falhou
 */
export function hapticError(): void {
  haptic('error');
}

/**
 * Feedback haptic para avisos
 * Ex: Ação requer confirmação
 */
export function hapticWarning(): void {
  haptic('warning');
}

/**
 * Feedback haptic leve para seleção
 * Ex: Clicar em um item da lista
 */
export function hapticSelection(): void {
  haptic('selection');
}

/**
 * Feedback haptic para ações importantes
 * Ex: Confirmar compra, finalizar checkout
 */
export function hapticHeavy(): void {
  haptic('heavy');
}

