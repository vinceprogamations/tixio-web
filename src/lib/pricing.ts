export interface PricedEvent {
  price?: number | string;
  feePercent?: number | string;
  ticketTypes?: Array<{ id: string; price?: number | string }>;
}

export interface Coupon {
  tipo?: string;
  valor?: number | string;
}

const toCents = (value: unknown) => Math.max(0, Math.round((Number(value) || 0) * 100));

/** Calcula o pedido em centavos. A taxa incide sobre o valor já com desconto. */
export function calculateOrder(event: PricedEvent, quantity: number, ticketTypeId?: string | null, coupon?: Coupon | null) {
  const types = Array.isArray(event.ticketTypes) ? event.ticketTypes : [];
  const type = ticketTypeId ? types.find((t) => t.id === ticketTypeId) : types[0];
  if (ticketTypeId && !type) throw new Error("INVALID_TICKET_TYPE");

  const unitPrice = toCents(type?.price || event.price);
  const subtotal = unitPrice * quantity;

  let discount = 0;
  if (coupon) {
    const value = Math.max(0, Number(coupon.valor) || 0);
    discount = coupon.tipo === "percent" ? Math.round((subtotal * value) / 100) : toCents(value);
    discount = Math.min(discount, subtotal);
  }

  const feePercent = Math.min(100, Math.max(0, Number(event.feePercent) || 0));
  const fee = Math.round(((subtotal - discount) * feePercent) / 100);
  return { unitPrice, subtotal, discount, fee, total: subtotal - discount + fee };
}
