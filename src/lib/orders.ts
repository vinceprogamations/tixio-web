import { adminDb } from "@/lib/firebase-admin";
import { calculateOrder, type Coupon, type PricedEvent } from "@/lib/pricing";
import { validateFirestoreId } from "@/utils/validation";

export class OrderError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

/** Monta o pedido só com dados do banco. Nada de preço, taxa ou organizador vem do navegador. */
export async function loadOrder(input: { eventId?: unknown; quantity?: unknown; ticketTypeId?: unknown; couponCode?: unknown }) {
  const { eventId, quantity } = input;
  if (typeof eventId !== "string" || !validateFirestoreId(eventId).valid) throw new OrderError("Evento inválido");
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    throw new OrderError("Quantidade inválida");
  }

  const event = (await adminDb.collection("events").doc(eventId).get()).data();
  if (!event || event.active === false || event.draft === true) throw new OrderError("Evento não disponível", 404);
  if (Number(event.tickets || 0) < quantity) throw new OrderError("Quantidade de ingressos indisponível", 409);

  let coupon: Coupon | null = null;
  let couponId = "";
  const couponCode = typeof input.couponCode === "string" ? input.couponCode.trim().toUpperCase() : "";
  if (couponCode) {
    const found = await adminDb.collection("cupons")
      .where("codigo", "==", couponCode)
      .where("organizerUid", "==", event.organizerUid)
      .limit(1)
      .get();
    if (found.empty) throw new OrderError("Cupom inválido ou não encontrado");
    coupon = found.docs[0].data() as Coupon;
    couponId = found.docs[0].id;
  }

  const types: Array<{ id: string; tickets?: number }> = Array.isArray(event.ticketTypes) ? event.ticketTypes : [];
  const ticketTypeId = typeof input.ticketTypeId === "string" && input.ticketTypeId ? input.ticketTypeId : types[0]?.id ?? null;
  const type = types.find((t) => t.id === ticketTypeId);
  if (type?.tickets !== undefined && Number(type.tickets) < quantity) {
    throw new OrderError("Quantidade de ingressos indisponível para este tipo", 409);
  }
  try {
    const amounts = calculateOrder(event as PricedEvent, quantity, ticketTypeId, coupon);
    return { eventId, quantity, organizerUid: String(event.organizerUid), couponId, ticketTypeId, ...amounts };
  } catch {
    throw new OrderError("Tipo de ingresso inválido");
  }
}
