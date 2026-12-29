import { adminAuth } from "@/lib/firebase-admin";

/** Retorna o UID do token Firebase enviado na requisição, ou null se não houver token válido. */
export async function getRequestUid(request: { headers: { get(name: string): string | null } }): Promise<string | null> {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return null;
  try {
    return (await adminAuth.verifyIdToken(header.slice(7))).uid;
  } catch {
    return null;
  }
}
