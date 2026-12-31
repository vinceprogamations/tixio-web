/** Rotas do servidor contra o Firestore local. Só o login e o Stripe são simulados. */
const intents: Record<string, Record<string, unknown>> = {};
const createIntent = jest.fn(async (args: Record<string, unknown>) => {
  const id = `pi_${Object.keys(intents).length + 1}`;
  intents[id] = { ...args, id, client_secret: `${id}_secret`, status: 'succeeded' };
  return intents[id];
});
const refund = jest.fn(async (args: { payment_intent: string }) => {
  intents[args.payment_intent].latest_charge = { refunded: true };
});
jest.mock('@/lib/stripe-server', () => ({
  getStripe: () => ({
    paymentIntents: { create: createIntent, retrieve: async (id: string) => intents[id] },
    refunds: { create: refund },
  }),
}));
jest.mock('@/lib/request-auth', () => ({
  getRequestUid: async (request: Request) => request.headers.get('x-test-uid'),
  getAccountEmail: async () => null,
}));

import { adminDb } from '@/lib/firebase-admin';
import { POST as createPayment } from '@/app/api/create-payment-intent/route';
import { POST as confirmPayment } from '@/app/api/confirm-payment/route';
import { POST as stripeWebhook } from '@/app/api/stripe-webhook/route';
import { POST as validateTicket } from '@/app/api/validate-ticket/route';
import { GET as participants } from '@/app/api/reports/participants/route';
import { POST as exportReport } from '@/app/api/reports/export/route';
import { POST as validateCoupon } from '@/app/api/validate-coupon/route';
import { POST as submitFeedback } from '@/app/api/submit-feedback/route';
import { GET as validationAttempts } from '@/app/api/validation-attempts/route';
import { GET as myReview, POST as sendReview } from '@/app/api/reviews/route';
import { DELETE as deleteEvent, PATCH as editEvent } from '@/app/api/events/[id]/route';
import { brazilDay } from '@/lib/brazil-day';

let ip = 0;
const headers = (uid?: string) => ({ 'x-forwarded-for': String(ip++), ...(uid && { 'x-test-uid': uid }) });
const post = (route: (r: Request) => Promise<Response>, body: unknown, uid?: string) =>
  route(new Request('http://localhost/api', { method: 'POST', headers: headers(uid), body: JSON.stringify(body) }));

const buy = async (extra = {}) => {
  const created = await (await post(createPayment, { eventId: 'show', quantity: 1, ...extra })).json();
  return { paymentIntentId: created.paymentIntentId, clientSecret: created.clientSecret, buyerName: 'Ana', buyerEmail: 'ana@example.com' };
};

beforeEach(async () => {
  for (const name of ['events', 'tickets', 'users', 'cupons', 'validationAttempts', 'feedback', 'reviews']) {
    const snap = await adminDb.collection(name).get();
    await Promise.all(snap.docs.map((doc) => doc.ref.delete()));
  }
  await adminDb.doc('events/show').set({ organizerUid: 'org', price: 100, feePercent: 10, tickets: 5, active: true });
});

it('ignora preço, taxa e organizador enviados pelo navegador', async () => {
  await post(createPayment, { eventId: 'show', quantity: 2, unitPrice: 0.01, feePercent: 0, organizerUid: 'golpista' });
  expect(createIntent).toHaveBeenLastCalledWith(
    expect.objectContaining({ amount: 22000, metadata: expect.objectContaining({ organizerUid: 'org' }) })
  );
});

it('recusa quantidade fracionada, estoque insuficiente e cupom inexistente', async () => {
  expect((await post(createPayment, { eventId: 'show', quantity: 1.5 })).status).toBe(400);
  expect((await post(createPayment, { eventId: 'show', quantity: 6 })).status).toBe(409);
  expect((await post(createPayment, { eventId: 'show', quantity: 1, couponCode: 'NADA' })).status).toBe(400);
});

it('gera um só ingresso por pagamento, mesmo com confirmações simultâneas', async () => {
  const payment = await buy();
  const replies = await Promise.all([1, 2, 3].map(() => post(confirmPayment, payment)));
  const codes = await Promise.all(replies.map(async (r) => (await r.json()).ticketCode));

  expect(replies.map((r) => r.status)).toEqual([200, 200, 200]);
  expect(new Set(codes).size).toBe(1);
  expect((await adminDb.collection('tickets').get()).size).toBe(1);
  expect((await adminDb.doc('events/show').get()).data()!.tickets).toBe(4);
});

it('recusa confirmação sem o segredo do pagamento', async () => {
  const payment = await buy();
  expect((await post(confirmPayment, { ...payment, clientSecret: 'outro' })).status).toBe(403);
});

it('faz o check-in uma única vez, só para o dono do evento', async () => {
  const { ticketCode } = await (await post(confirmPayment, await buy())).json();
  expect((await post(validateTicket, { ticketCode })).status).toBe(401);
  expect((await post(validateTicket, { ticketCode, organizerUid: 'org' }, 'outro')).status).toBe(403);

  const replies = await Promise.all([1, 2].map(() => post(validateTicket, { ticketCode, eventId: 'show' }, 'org')));
  expect(replies.map((r) => r.status).sort()).toEqual([200, 409]);
});

it('mostra participantes só para o organizador logado', async () => {
  await post(confirmPayment, await buy());
  const { NextRequest } = await import('next/server');
  const get = (uid?: string) =>
    participants(new NextRequest('http://localhost/api?eventId=show&organizerUid=org', { headers: headers(uid) }));

  expect((await get()).status).toBe(401);
  expect((await get('outro')).status).toBe(401);
  const reply = await get('org');
  expect(reply.status).toBe(200);
  expect((await reply.json()).participants).toHaveLength(1);
});

it('devolve o dinheiro quando o último ingresso já saiu, e não emite depois', async () => {
  await adminDb.doc('events/show').update({ tickets: 1 });
  const [first, second] = [await buy(), await buy()];
  expect((await post(confirmPayment, first)).status).toBe(200);

  const late = await post(confirmPayment, second);
  expect(late.status).toBe(409);
  expect((await late.json()).code).toBe('REFUNDED');
  expect(refund).toHaveBeenCalledWith({ payment_intent: second.paymentIntentId }, expect.anything());

  await adminDb.doc('events/show').update({ tickets: 5 });
  expect((await post(confirmPayment, second)).status).toBe(409);
  expect((await adminDb.collection('tickets').get()).size).toBe(1);
});

it('respeita e baixa o estoque de cada tipo de ingresso', async () => {
  await adminDb.doc('events/show').update({ ticketTypes: [{ id: 'vip', label: 'VIP', price: 200, tickets: 1 }, { id: 'pista', label: 'Pista', price: 50, tickets: 4 }] });
  expect((await post(createPayment, { eventId: 'show', quantity: 2, ticketTypeId: 'vip' })).status).toBe(409);
  await post(confirmPayment, await buy({ ticketTypeId: 'vip' }));

  const event = (await adminDb.doc('events/show').get()).data()!;
  expect(event.tickets).toBe(4);
  expect(event.ticketTypes.map((t: { tickets: number }) => t.tickets)).toEqual([0, 4]);
  expect((await adminDb.collection('tickets').get()).docs[0].data().ticketType).toBe('VIP');
});

it('não junta compras de convidados só porque o e-mail é igual', async () => {
  await post(confirmPayment, await buy());
  await post(confirmPayment, await buy());
  const owners = (await adminDb.collection('tickets').get()).docs.map((doc) => doc.data().userUid);
  expect(new Set(owners).size).toBe(2);
});

describe('aviso do Stripe', () => {
  const notify = (id: string, type = 'payment_intent.succeeded') =>
    post(stripeWebhook, { type, data: { object: { id, status: 'succeeded', metadata: { eventId: 'forjado' } } } });
  const buyer = { buyerEmail: 'ana@example.com', buyerName: 'Ana' };
  const tickets = async () => (await adminDb.collection('tickets').get()).docs.map((doc) => doc.data());

  it('emite o ingresso se a página fechar antes da confirmação', async () => {
    const payment = await buy(buyer);
    expect((await notify(payment.paymentIntentId)).status).toBe(200);
    expect(await tickets()).toEqual([expect.objectContaining({ eventId: 'show', buyerEmail: 'ana@example.com', price: 100 })]);
  });

  it('não duplica com a confirmação da página, que completa o CPF', async () => {
    const payment = await buy(buyer);
    await notify(payment.paymentIntentId);
    const reply = await post(confirmPayment, { ...payment, buyerCpf: '52998224725' });
    await notify(payment.paymentIntentId);
    const [ticket, ...others] = await tickets();
    expect(others).toHaveLength(0);
    expect(ticket.buyerCpf).toBe('52998224725');
    expect((await reply.json()).ticketCode).toBe(ticket.code);
    expect((await adminDb.doc('events/show').get()).data()!.tickets).toBe(4);
  });

  it('não emite nada para pagamento não aprovado ou outro tipo de aviso', async () => {
    const payment = await buy(buyer);
    await notify(payment.paymentIntentId, 'payment_intent.created');
    intents[payment.paymentIntentId].status = 'requires_payment_method';
    await notify(payment.paymentIntentId);
    expect(await tickets()).toHaveLength(0);
  });
});

const DAY = 24 * 60 * 60 * 1000;
const show = async () => (await adminDb.doc('events/show').get()).data()!;
const allTickets = async () => (await adminDb.collection('tickets').get()).docs.map((doc) => doc.data());

it('não vende evento que já aconteceu, mas vende no próprio dia', async () => {
  await adminDb.doc('events/show').update({ date: brazilDay(Date.now() - DAY) });
  expect((await post(createPayment, { eventId: 'show', quantity: 1 })).status).toBe(409);
  await adminDb.doc('events/show').update({ date: brazilDay(Date.now()) });
  expect((await post(createPayment, { eventId: 'show', quantity: 1 })).status).toBe(200);
});

it('devolve o dinheiro se o evento foi excluído durante o pagamento', async () => {
  const payment = await buy();
  await adminDb.doc('events/show').delete();
  const reply = await post(confirmPayment, payment);
  expect(reply.status).toBe(409);
  expect((await reply.json()).code).toBe('REFUNDED');
  expect(refund).toHaveBeenLastCalledWith({ payment_intent: payment.paymentIntentId }, expect.anything());
});

it('não inventa o motivo quando a devolução já tinha sido feita pelo aviso do Stripe', async () => {
  const payment = await buy();
  await adminDb.doc('events/show').delete();
  await post(confirmPayment, payment);
  const again = await post(confirmPayment, payment);
  expect(again.status).toBe(409);
  expect((await again.json()).error).not.toMatch(/ingressos acabaram/);
});

it('recusa logo o cupom que deixa o total abaixo do mínimo do cartão', async () => {
  await adminDb.doc('cupons/tudo').set({ organizerUid: 'org', codigo: 'TUDO', tipo: 'percent', valor: 100 });
  const reply = await post(validateCoupon, { eventId: 'show', quantity: 1, couponCode: 'TUDO' });
  expect(reply.status).toBe(400);
  expect((await reply.json()).error).toContain('R$ 0,50');
});

it('exporta participantes com tipo, quantidade, cupom e sem fórmula executável', async () => {
  await adminDb.doc('events/show').update({ ticketTypes: [{ id: 'vip', label: 'VIP', price: 100, tickets: 5 }] });
  await adminDb.doc('cupons/dez').set({ organizerUid: 'org', codigo: 'DEZ', tipo: 'percent', valor: 10 });
  const payment = await buy({ quantity: 2, couponCode: 'DEZ' });
  await post(confirmPayment, { ...payment, buyerName: '=HYPERLINK("http://x")' });
  await adminDb.doc(`tickets/${payment.paymentIntentId}`).update({ createdAt: new Date('2026-05-10T01:30:00Z') });

  const reply = await (await post(exportReport as never, { eventId: 'show', organizerUid: 'org' }, 'org')).json();
  const [header, line] = decodeURIComponent(reply.downloadUrl.split(',').slice(1).join(',')).split('\n');
  expect(header).toContain('Quantidade');
  expect(line).toContain(`"'=HYPERLINK`);
  expect(line).toContain('"VIP","2"');
  expect(line).toContain('"DEZ"');
  expect(line).toContain('09/05/2026');
});

it('exporta só os ingressos que estão na tela, na mesma ordem', async () => {
  for (const id of ['a', 'b', 'c']) {
    await adminDb.doc(`tickets/${id}`).set({ eventId: 'show', organizerUid: 'org', buyerName: `Pessoa ${id}`, quantity: 1, price: 1, createdAt: new Date() });
  }
  await adminDb.doc('tickets/alheio').set({ eventId: 'outro', organizerUid: 'outro', buyerName: 'Pessoa alheia' });
  const body = { eventId: 'show', organizerUid: 'org', scope: 'page', ticketIds: ['c', 'a', 'alheio'] };
  const reply = await (await post(exportReport as never, body, 'org')).json();
  const lines = decodeURIComponent(reply.downloadUrl.split(',').slice(1).join(',')).split('\n').slice(1);
  expect(lines.map((line) => line.split(',')[0])).toEqual(['"Pessoa c"', '"Pessoa a"']);
});

it('deixa a portaria validar mais de 30 ingressos por minuto na mesma rede', async () => {
  const statuses = [];
  for (let i = 0; i < 40; i++) {
    const request = new Request('http://localhost/api/fila', { method: 'POST', headers: { 'x-forwarded-for': 'portaria', 'x-test-uid': 'org', authorization: 'Bearer org' }, body: '{}' });
    statuses.push((await validateTicket(request)).status);
  }
  expect(statuses).not.toContain(429);
});

it('guarda um feedback só, mesmo com envios simultâneos', async () => {
  await adminDb.doc('tickets/t').set({ userUid: 'ana', eventId: 'show', organizerUid: 'org' });
  const replies = await Promise.all([1, 2, 3].map(() => post(submitFeedback, { ticketId: 't', npsScore: 0 }, 'ana')));
  expect(replies.map((r) => r.status).sort()).toEqual([200, 409, 409]);
  expect((await adminDb.collection('feedback').get()).docs.map((doc) => doc.data().npsScore)).toEqual([0]);
});

it('conta só as tentativas do evento pedido', async () => {
  for (const eventId of ['show', 'outro']) {
    await adminDb.collection('validationAttempts').add({ organizerUid: 'org', eventId, status: 'failed', ticketCode: 'x', timestamp: new Date() });
  }
  const reply = await validationAttempts(new Request('http://localhost/api?eventId=show', { headers: headers('org') }));
  expect((await reply.json()).totalAttempts).toBe(1);
});

it('não revela detalhes internos quando o servidor falha', async () => {
  const reply = await post(createPayment, null);
  expect(reply.status).toBe(500);
  expect((await reply.json()).error).not.toMatch(/undefined|null|property|destructure/i);
});

describe('avaliações', () => {
  const review = { eventId: 'show', rating: 5, comment: ' Ótimo ' };
  beforeEach(async () => {
    await adminDb.doc('events/show').update({ eventName: 'Show', date: brazilDay(Date.now() - DAY) });
    await adminDb.doc('tickets/t').set({ userUid: 'ana', eventId: 'show', organizerUid: 'org' });
  });

  it('aceita uma por pessoa, só de quem foi ao evento', async () => {
    expect((await post(sendReview, review)).status).toBe(401);
    expect((await post(sendReview, review, 'bia')).status).toBe(403);
    expect((await post(sendReview, { ...review, rating: 9 }, 'ana')).status).toBe(400);
    expect((await post(sendReview, { ...review, comment: { x: 1 } }, 'ana')).status).toBe(400);
    const replies = await Promise.all([1, 2].map(() => post(sendReview, { ...review, organizerUid: 'rival' }, 'ana')));
    expect(replies.map((r) => r.status).sort()).toEqual([200, 409]);
    const saved = (await adminDb.collection('reviews').get()).docs.map((doc) => doc.data());
    expect(saved).toEqual([expect.objectContaining({ organizerUid: 'org', userUid: 'ana', eventName: 'Show', rating: 5, comment: 'Ótimo' })]);
    const seen = await myReview(new Request('http://localhost/api/reviews/?eventId=show', { headers: headers('ana') }));
    expect(await seen.json()).toEqual({ reviewed: true });
  });

  it('recusa antes de o evento acontecer', async () => {
    await adminDb.doc('events/show').update({ date: brazilDay(Date.now() + DAY) });
    expect((await post(sendReview, review, 'ana')).status).toBe(409);
  });
});

describe('edição do evento pelo organizador', () => {
  const context = { params: Promise.resolve({ id: 'show' }) };
  const patch = (body: unknown, uid = 'org') =>
    editEvent(new Request('http://localhost/api', { method: 'PATCH', headers: headers(uid), body: JSON.stringify(body) }), context);
  const remove = (uid = 'org') => deleteEvent(new Request('http://localhost/api', { method: 'DELETE', headers: headers(uid) }), context);

  it('leva o novo preço e o novo estoque até o checkout', async () => {
    await adminDb.doc('events/show').update({ ticketTypes: [{ id: 'default', label: 'Inteira', price: 100, tickets: 5 }] });
    expect((await patch({ price: 80, ticketsDelta: 10 })).status).toBe(200);
    expect(await show()).toMatchObject({ price: 80, tickets: 15, ticketTypes: [{ price: 80, tickets: 15 }] });
    await post(createPayment, { eventId: 'show', quantity: 1 });
    expect(createIntent).toHaveBeenLastCalledWith(expect.objectContaining({ amount: 8800 }));
  });

  it('soma ao estoque atual, sem devolver o que foi vendido enquanto o formulário estava aberto', async () => {
    await post(confirmPayment, await buy({ quantity: 3 }));
    await patch({ ticketsDelta: 1 });
    expect((await show()).tickets).toBe(3);
    await patch({ ticketsDelta: -50 });
    expect((await show()).tickets).toBe(0);
  });

  it('edita um tipo sem mexer nos outros', async () => {
    await adminDb.doc('events/show').update({ ticketTypes: [{ id: 'default', price: 100, tickets: 5 }, { id: 'vip', price: 200, tickets: 0 }] });
    expect((await patch({ ticketTypes: [{ id: 'vip', price: 250, ticketsDelta: 8 }] })).status).toBe(200);
    expect(await show()).toMatchObject({ price: 100, tickets: 8, ticketTypes: [{ price: 100, tickets: 5 }, { price: 250, tickets: 8 }] });
  });

  it('mexer no estoque de um tipo não põe à venda lugares já vendidos', async () => {
    const types = [{ id: 'a', price: 100, tickets: 40 }, { id: 'b', price: 100, tickets: 100 }];
    await adminDb.doc('events/show').update({ tickets: 40, ticketTypes: types });
    await patch({ ticketTypes: [{ id: 'b', ticketsDelta: -10 }] });
    expect(await show()).toMatchObject({ tickets: 40, ticketTypes: [{ tickets: 40 }, { tickets: 90 }] });
    await patch({ ticketTypes: [{ id: 'b', ticketsDelta: 1 }] });
    expect((await show()).tickets).toBe(41);
  });

  it('troca a categoria também na lista usada pelas recomendações', async () => {
    await adminDb.doc('events/show').update({ category: 'Música', categories: ['Música', 'Arte'] });
    await patch({ category: 'Teatro' });
    expect(await show()).toMatchObject({ category: 'Teatro', categories: ['Teatro', 'Arte'] });
  });

  it('recusa valor inválido e quem não é dono', async () => {
    for (const body of [{ price: 0 }, { price: -1 }, { price: 'x' }, { ticketsDelta: 1.5 }, { date: '' }, { date: '31/12/2026' }, { eventName: ' ' }, { ticketTypes: [{ id: 'nada', price: 5 }] }, { organizerUid: 'outro' }, {}]) {
      expect([body, (await patch(body)).status]).toEqual([body, 400]);
    }
    expect((await patch({ price: 1 }, 'outro')).status).toBe(403);
    expect(await show()).toMatchObject({ price: 100, organizerUid: 'org' });
  });

  it('publica o rascunho completo e explica o que falta no incompleto', async () => {
    await adminDb.doc('events/show').set({ organizerUid: 'org', draft: true, active: false, eventName: 'Show' });
    const missing = await patch({ publish: true });
    expect(missing.status).toBe(400);
    expect((await missing.json()).error).toMatch(/data.*local.*preço.*ingressos/i);
    await patch({ date: brazilDay(Date.now() + DAY), location: 'Arena', price: 50, ticketsDelta: 10 });
    expect((await patch({ publish: true })).status).toBe(200);
    expect((await post(createPayment, { eventId: 'show', quantity: 1 })).status).toBe(200);
  });

  it('não exclui evento com ingresso vendido', async () => {
    expect((await remove('outro')).status).toBe(403);
    await post(confirmPayment, await buy());
    expect((await remove()).status).toBe(409);
    expect(await allTickets()).toHaveLength(1);
    expect(await show()).toBeDefined();
    await Promise.all((await adminDb.collection('tickets').get()).docs.map((doc) => doc.ref.delete()));
    expect((await remove()).status).toBe(200);
    expect(await show()).toBeUndefined();
  });
});
