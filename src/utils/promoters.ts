export interface Promoter {
  id: string;
  name: string;
  email: string;
  commissionType: "percent" | "fixed" | "tickets";
  commissionValue: number;
  linkCode: string;
}

interface TrackedSale {
  promoterLinkCode?: string | null;
  quantity: number;
  price?: number;
}

/** Vendas e comissão de cada promoter, a partir dos ingressos comprados pelo link dele. */
export function withPromoterSales<T extends Promoter>(promoters: T[], tickets: TrackedSale[]) {
  return promoters.map((promoter) => {
    const sold = tickets.filter((ticket) => ticket.promoterLinkCode === promoter.linkCode);
    const totalSales = sold.reduce((sum, ticket) => sum + (ticket.price ?? 0), 0);
    const ticketCount = sold.reduce((sum, ticket) => sum + ticket.quantity, 0);
    const totalCommission = promoter.commissionType === "percent"
      ? totalSales * (promoter.commissionValue / 100)
      : promoter.commissionValue * ticketCount;
    return { ...promoter, totalSales, ticketCount, totalCommission };
  });
}

export type PromoterSales = ReturnType<typeof withPromoterSales>[number];
