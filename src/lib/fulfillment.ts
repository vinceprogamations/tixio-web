import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe-server";
import { inBackground, notifyPurchase, notifyRefund } from "@/lib/notifications";
import { Buyer, EventGoneError, issueTicket, SoldOutError } from "@/lib/tickets-server";

export type Fulfillment =
  | { status: "issued"; ticketCode: string }
  /** `eventGone` só é conhecido por quem fez a devolução. */
  | { status: "refunded"; eventGone?: boolean }
  | { status: "unpaid" };

/** Busca o pagamento no Stripe, que é a fonte da verdade sobre valor e status. */
export function retrievePayment(paymentIntentId: string) {
  return getStripe().paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] });
}

/** Entrega o ingresso de um pagamento aprovado ou devolve o valor se os ingressos acabaram ou o evento foi excluído. */
export async function fulfillPayment(payment: Stripe.PaymentIntent, buyer: Buyer): Promise<Fulfillment> {
  if (payment.status !== "succeeded") return { status: "unpaid" };
  const charge = payment.latest_charge;
  if (charge && typeof charge !== "string" && charge.refunded) return { status: "refunded" };

  try {
    const ticketCode = await issueTicket(payment.id, payment.metadata, buyer);
    inBackground(() => notifyPurchase(payment.id, payment.amount / 100));
    return { status: "issued", ticketCode };
  } catch (error) {
    const eventGone = error instanceof EventGoneError;
    if (!eventGone && !(error instanceof SoldOutError)) throw error;
    await getStripe().refunds.create({ payment_intent: payment.id }, { idempotencyKey: `refund_${payment.id}` });
    // Quem fechou a página antes da confirmação só fica sabendo por aqui
    inBackground(() => notifyRefund({ id: payment.id, eventId: payment.metadata.eventId, email: buyer.email, name: buyer.name, amount: payment.amount / 100 }));
    return { status: "refunded", eventGone };
  }
}
