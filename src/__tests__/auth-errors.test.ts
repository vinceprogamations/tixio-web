import { authErrorMessage } from "@/utils/authErrors";

describe("mensagens de login", () => {
  it.each([
    ["auth/email-already-in-use", "Este e-mail já tem conta. Entre com a sua senha."],
    ["auth/weak-password", "A senha precisa ter pelo menos 6 caracteres."],
    ["auth/wrong-password", "Credenciais inválidas. Verifique email e senha, ou registre-se."],
    ["auth/popup-closed-by-user", "Popup fechado antes da conclusão."],
  ])("%s", (code, message) => {
    expect(authErrorMessage({ code, message: `Firebase: Error (${code}).` })).toBe(message);
  });
  it("nunca mostra o texto cru do Firebase", () => {
    expect(authErrorMessage({ code: "auth/internal-error", message: "Firebase: Error (auth/internal-error)." })).toBe("Não foi possível entrar agora. Tente de novo em alguns minutos.");
  });
});
