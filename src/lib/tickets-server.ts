import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";

/** O pagamento foi aprovado, mas os ingressos acabaram antes da confirmação. */
export class SoldOutError extends Error {}

/** O pagamento foi aprovado, mas o evento não existe mais. */
export class EventGoneError extends Error {}

export interface Buyer {
  name?: string;
  email: string;
  cpf?: string;
  promoterLinkCode?: string;
}

/**
 * Emite o ingresso de um pagamento aprovado. O ID do documento é o do pagamento,
 * então confirmar o mesmo pagamento de novo devolve o mesmo ingresso.
 */
export async function issueTicket(paymentIntentId: string, metadata: Record<string, string>, buyer: Buyer): Promise<string> {
  const ticketRef = adminDb.collection("tickets").doc(paymentIntentId);
  const eventRef = adminDb.collection("events").doc(metadata.eventId);
  const quantity = Number(metadata.quantity);
  const email = buyer.email.trim().toLowerCase();

  return adminDb.runTransaction(async (trx) => {
    const existing = await trx.get(ticketRef);
    if (existing.exists) {
      // O aviso do Stripe não traz o CPF: a confirmação da página completa o ingresso
      if (buyer.cpf && !existing.data()!.buyerCpf) trx.update(ticketRef, { buyerCpf: buyer.cpf });
      return existing.data()!.code as string;
    }

    // Pagamentos confirmados antes desta versão usavam IDs aleatórios.
    const legacy = await trx.get(adminDb.collection("tickets").where("paymentIntentId", "==", paymentIntentId).limit(1));
    if (!legacy.empty) return legacy.docs[0].data().code as string;

    const event = await trx.get(eventRef);
    if (!event.exists) throw new EventGoneError("Evento não encontrado");
    const available = Number(event.data()!.tickets || 0);
    const types: Array<{ id: string; label?: string; tickets?: number }> = event.data()!.ticketTypes ?? [];
    const type = types.find((t) => t.id === metadata.ticketTypeId);
    const typeAvailable = type?.tickets === undefined ? available : Number(type.tickets);
    if (Math.min(available, typeAvailable) < quantity) throw new SoldOutError("Ingressos esgotados");

    const couponRef = metadata.couponId ? adminDb.collection("cupons").doc(metadata.couponId) : null;
    const coupon = couponRef ? await trx.get(couponRef) : null;

    let userUid = metadata.userUid;
    if (!userUid) {
      // Um cadastro por compra: o e-mail não foi verificado, então não serve para juntar compras
      const guestRef = adminDb.collection("users").doc();
      userUid = guestRef.id;
      trx.set(guestRef, {
        email,
        name: buyer.name || "",
        status: "guest",
        type: "person",
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    trx.update(eventRef, {
      tickets: available - quantity,
      ...(type?.tickets !== undefined && {
        ticketTypes: types.map((t) => (t === type ? { ...t, tickets: typeAvailable - quantity } : t)),
      }),
    });
    if (couponRef && coupon?.exists) trx.update(couponRef, { usos: FieldValue.increment(1) });

    const code = crypto.randomUUID();
    const unitPrice = Number(metadata.unitPrice) / 100;
    const discount = Number(metadata.discount) / 100;
    trx.set(ticketRef, {
      userUid,
      eventId: metadata.eventId,
      organizerUid: metadata.organizerUid,
      quantity,
      price: unitPrice * quantity - discount,
      unitPrice,
      discount,
      couponCode: coupon?.data()?.codigo ?? null,
      code,
      paymentIntentId,
      ticketTypeId: metadata.ticketTypeId || null,
      ticketType: type?.label || null,
      status: "ativo",
      createdAt: FieldValue.serverTimestamp(),
      buyerName: buyer.name || null,
      buyerEmail: email,
      buyerCpf: buyer.cpf || null,
      promoterLinkCode: buyer.promoterLinkCode || null,
    });
    return code;
  });
}
