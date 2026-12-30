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

let ip = 0;
const headers = (uid?: string) => ({ 'x-forwarded-for': String(ip++), ...(uid && { 'x-test-uid': uid }) });
const post = (route: (r: Request) => Promise<Response>, body: unknown, uid?: string) =>
  route(new Request('http://localhost/api', { method: 'POST', headers: headers(uid), body: JSON.stringify(body) }));

const buy = async (extra = {}) => {
  const created = await (await post(createPayment, { eventId: 'show', quantity: 1, ...extra })).json();
  return { paymentIntentId: created.paymentIntentId, clientSecret: created.clientSecret, buyerName: 'Ana', buyerEmail: 'ana@example.com' };
};

beforeEach(async () => {
  for (const name of ['events', 'tickets', 'users', 'cupons', 'validationAttempts']) {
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
