import { auth } from "@/lib/firebase";

/** Cabeçalho com o token do usuário logado, para as rotas de API. */
export async function authHeader(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
