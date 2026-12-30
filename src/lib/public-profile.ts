import type { DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";

/** Quem pode ver o perfil de um cliente, conforme a escolha feita nas configurações. */
export async function canSeeProfile(uid: string, user: DocumentData, viewerUid: string | null): Promise<boolean> {
  if (viewerUid === uid) return true;
  const visibility = user.preferences?.profileVisibility ?? "public";
  if (visibility === "public") return true;
  if (visibility === "private" || !viewerUid) return false;
  // Restrito: só organizadores de eventos para os quais a pessoa tem ingresso
  const shared = await adminDb.collection("tickets").where("userUid", "==", uid).get();
  return shared.docs.some((doc) => doc.data().organizerUid === viewerUid);
}

/** Primeiro nome e inicial do sobrenome: o suficiente para uma avaliação pública. */
export function shortName(name?: string): string {
  const [first, ...rest] = (name ?? "").trim().split(/\s+/);
  return first ? [first, rest.length ? `${rest[rest.length - 1][0]}.` : ""].join(" ").trim() : "Cliente";
}
