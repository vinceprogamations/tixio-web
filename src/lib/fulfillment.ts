import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe-server";
import { inBackground, notifyPurchase } from "@/lib/notifications";
import { Buyer, issueTicket, SoldOutError } from "@/lib/tickets-server";

export type Fulfillment =
  | { status: "issued"; ticketCode: string }
  | { status: "refunded" }
  | { status: "unpaid" };

/** Busca o pagamento no Stripe, que é a fonte da verdade sobre valor e status. */
export function retrievePayment(paymentIntentId: string) {
  return getStripe().paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] });
}

/** Entrega o ingresso de um pagamento aprovado ou devolve o valor se os ingressos acabaram. */
export async function fulfillPayment(payment: Stripe.PaymentIntent, buyer: Buyer): Promise<Fulfillment> {
  if (payment.status !== "succeeded") return { status: "unpaid" };
  const charge = payment.latest_charge;
  if (charge && typeof charge !== "string" && charge.refunded) return { status: "refunded" };

  try {
    const ticketCode = await issueTicket(payment.id, payment.metadata, buyer);
    inBackground(() => notifyPurchase(payment.id, payment.amount / 100));
    return { status: "issued", ticketCode };
  } catch (error) {
    if (!(error instanceof SoldOutError)) throw error;
    await getStripe().refunds.create({ payment_intent: payment.id }, { idempotencyKey: `refund_${payment.id}` });
    return { status: "refunded" };
  }
}
