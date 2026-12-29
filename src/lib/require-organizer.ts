import { NextRequest } from "next/server";
import { adminAuth } from "@/lib/firebase-admin";

/** Confirma que o token Firebase da requisição pertence ao organizador informado. */
export async function isOrganizerRequest(request: NextRequest, organizerUid: string): Promise<boolean> {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  try {
    const { uid } = await adminAuth.verifyIdToken(header.slice(7));
    return uid === organizerUid;
  } catch {
    return false;
  }
}
