import { withPromoterSales } from '@/utils/promoters';

const promoter = (commissionType: 'percent' | 'fixed' | 'tickets', commissionValue: number) =>
  ({ id: 'p1', name: 'Bia', email: 'bia@example.com', linkCode: 'promo_1', commissionType, commissionValue });
const tickets = [
  { promoterLinkCode: 'promo_1', quantity: 2, price: 200 },
  { promoterLinkCode: 'promo_1', quantity: 1, price: 50 },
  { promoterLinkCode: 'outro', quantity: 9, price: 900 },
];

it('soma só as vendas do link e calcula a comissão percentual sobre o valor pago', () => {
  expect(withPromoterSales([promoter('percent', 10)], tickets)[0]).toMatchObject({ totalSales: 250, ticketCount: 3, totalCommission: 25 });
});

it('a comissão por ingresso multiplica pela quantidade', () => {
  expect(withPromoterSales([promoter('tickets', 5)], tickets)[0].totalCommission).toBe(15);
});
