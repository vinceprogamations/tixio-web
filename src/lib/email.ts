import { createHash, createHmac, timingSafeEqual } from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";

export interface Email {
  /** Identifica o aviso (ex.: compra_pi_123). A mesma chave nunca é enviada duas vezes. */
  key: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Link de descadastro em um clique, obrigatório em e-mail promocional. */
  unsubscribeUrl?: string;
  attachments?: Array<{ filename: string; content: string; content_id?: string }>;
}

export type EmailResult = "sent" | "duplicate" | "skipped" | "not_configured" | "failed";

/** Sem domínio próprio, o Resend só entrega deste remetente para o dono da conta. */
const FROM = process.env.EMAIL_FROM || "Tixio <onboarding@resend.dev>";
/** Endereços reservados das contas de demonstração: enviar para eles só geraria devolução. */
const RESERVED = /@(.+\.)?example\.(com|org|net)$|\.(test|invalid|localhost)$/i;
const CLAIM_MS = 5 * 60 * 1000;

const defaultUrl = () => (process.env.NODE_ENV === "production" ? "https://tixio.vercel.app" : "http://localhost:3000");
export const baseUrl = () => (process.env.NEXT_PUBLIC_BASE_URL || defaultUrl()).replace(/\/$/, "");
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);

/** Reserva o envio no banco, para que avisos simultâneos da mesma compra gerem um e-mail só. */
async function claim(key: string, to: string): Promise<boolean> {
  const ref = adminDb.collection("emailLog").doc(key);
  return adminDb.runTransaction(async (trx) => {
    const log = (await trx.get(ref)).data();
    if (log?.status === "sent") return false;
    if (log?.status === "sending" && Date.now() - log.claimedAt < CLAIM_MS) return false;
    trx.set(ref, { to, status: "sending", claimedAt: Date.now(), createdAt: log?.createdAt ?? FieldValue.serverTimestamp() });
    return true;
  });
}

/** Envia pelo Resend. Nunca lança erro: um e-mail que falha não pode derrubar uma compra. */
export async function sendEmail(email: Email): Promise<EmailResult> {
  if (!email.to || RESERVED.test(email.to)) return "skipped";
  if (!emailConfigured()) return "not_configured";

  try {
    if (!(await claim(email.key, email.to))) return "duplicate";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": createHash("sha256").update(email.key).digest("hex"),
      },
      body: JSON.stringify({
        from: FROM,
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
        ...(process.env.EMAIL_REPLY_TO && { reply_to: process.env.EMAIL_REPLY_TO }),
        ...(email.attachments && { attachments: email.attachments }),
        ...(email.unsubscribeUrl && {
          headers: { "List-Unsubscribe": `<${email.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        }),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = await response.json().catch(() => ({}));
    await adminDb.collection("emailLog").doc(email.key).update(
      response.ok ? { status: "sent", resendId: body.id ?? null } : { status: "failed", error: `${response.status} ${body.name ?? ""}`.trim() }
    );
    if (!response.ok) console.error("E-mail recusado pelo Resend:", response.status, body.name);
    return response.ok ? "sent" : "failed";
  } catch (error) {
    console.error("Falha ao enviar e-mail:", error instanceof Error ? error.message : error);
    await adminDb.collection("emailLog").doc(email.key).set({ status: "failed" }, { merge: true }).catch(() => {});
    return "failed";
  }
}

const sign = (uid: string) => createHmac("sha256", process.env.CRON_SECRET ?? "").update(`descadastro:${uid}`).digest("hex");

/** Endereços para sair dos e-mails promocionais sem precisar entrar na conta. */
export function unsubscribeLinks(uid: string) {
  if (!process.env.CRON_SECRET) return null;
  const query = `u=${encodeURIComponent(uid)}&t=${sign(uid)}`;
  return { page: `${baseUrl()}/descadastrar/?${query}`, oneClick: `${baseUrl()}/api/email/unsubscribe/?${query}` };
}

export function validUnsubscribe(uid: string, token: string): boolean {
  if (!process.env.CRON_SECRET || !/^[0-9a-f]{64}$/.test(token)) return false;
  return timingSafeEqual(Buffer.from(sign(uid)), Buffer.from(token));
}
