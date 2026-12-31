interface SaleEvent {
  price?: number | string;
  tickets?: number | string;
  ticketTypes?: Array<{ id: string; label?: string; price?: number | string; tickets?: number | string }>;
}

/** O que está à venda, com o mesmo preço e o mesmo limite que o servidor aplica na compra. */
export function ticketOptions(event: SaleEvent) {
  const left = Math.max(0, Number(event.tickets) || 0);
  const types = Array.isArray(event.ticketTypes) ? event.ticketTypes : [];
  if (types.length === 0) return [{ id: null, label: "Ingresso", price: Number(event.price) || 0, available: left }];
  return types.map((type) => ({
    id: type.id,
    label: type.label || "Ingresso",
    price: Number(type.price ?? event.price) || 0,
    available: type.tickets === undefined ? left : Math.min(left, Math.max(0, Number(type.tickets) || 0)),
  }));
}

/** Quantidade vinda do endereço: inteira, no mínimo 1 e no máximo o que resta. */
export function parseQuantity(value: string | null, available: number) {
  return Math.max(1, Math.min(Math.trunc(Number(value)) || 1, available));
}
