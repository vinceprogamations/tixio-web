import { calculateOrder } from '@/lib/pricing';

const event = { price: 50, feePercent: 10, ticketTypes: [{ id: 'pista', price: 50 }, { id: 'vip', price: 120.5 }] };

describe('cálculo do pedido (centavos)', () => {
  it('usa o preço do tipo escolhido e soma a taxa', () => {
    expect(calculateOrder(event, 2, 'vip')).toEqual({ unitPrice: 12050, subtotal: 24100, discount: 0, fee: 2410, total: 26510 });
  });

  it('aplica a taxa depois do desconto', () => {
    expect(calculateOrder(event, 2, 'pista', { tipo: 'percent', valor: 20 })).toMatchObject({ discount: 2000, fee: 800, total: 8800 });
  });

  it('nunca desconta mais que o subtotal nem aceita valor negativo', () => {
    expect(calculateOrder(event, 1, 'pista', { tipo: 'fixed', valor: 999 }).total).toBe(0);
    expect(calculateOrder(event, 1, 'pista', { tipo: 'percent', valor: -50 }).discount).toBe(0);
  });

  it('não troca o preço zero de um tipo pelo preço do evento', () => {
    expect(calculateOrder({ price: 50, ticketTypes: [{ id: 'cortesia', price: 0 }] }, 1, 'cortesia').total).toBe(0);
    expect(calculateOrder({ price: 50, ticketTypes: [{ id: 'antigo' }] }, 1, 'antigo').total).toBe(5000);
  });

  it('recusa tipo de ingresso inexistente', () => {
    expect(() => calculateOrder(event, 1, 'gratis')).toThrow('INVALID_TICKET_TYPE');
  });
});
