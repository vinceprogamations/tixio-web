const INVALID = "Credenciais inválidas. Verifique email e senha, ou registre-se.";

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": INVALID,
  "auth/invalid-email": INVALID,
  "auth/wrong-password": INVALID,
  "auth/user-not-found": INVALID,
  "auth/email-already-in-use": "Este e-mail já tem conta. Entre com a sua senha.",
  "auth/weak-password": "A senha precisa ter pelo menos 6 caracteres.",
  "auth/user-disabled": "Esta conta foi desativada.",
  "auth/too-many-requests": "Muitas tentativas. Tente novamente em alguns minutos.",
  "auth/network-request-failed": "Falha de rede. Verifique sua conexão.",
  "auth/popup-closed-by-user": "Popup fechado antes da conclusão.",
  "auth/cancelled-popup-request": "Popup fechado antes da conclusão.",
  "auth/popup-blocked": "Popup bloqueado. Tente novamente ou use outro método de login.",
  "auth/unauthorized-domain": "O login com Google ainda não funciona neste endereço. Use e-mail e senha.",
};

/** Texto em português para um erro do login. O detalhe técnico fica só no console. */
export const authErrorMessage = (error: unknown) =>
  MESSAGES[(error as { code?: string } | null)?.code ?? ""] ?? "Não foi possível entrar agora. Tente de novo em alguns minutos.";
