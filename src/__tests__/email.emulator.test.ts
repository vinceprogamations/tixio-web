/** Avisos por e-mail contra o Firestore local. O envio ao Resend é simulado. */
process.env.RESEND_API_KEY = 'chave-de-teste';
process.env.CRON_SECRET = 'segredo-de-teste';

jest.mock('@/lib/request-auth', () => ({
  getRequestUid: async (request: Request) => request.headers.get('x-test-uid'),
  getAccountEmail: async (uid: string) => `${uid}@tixio.dev`,
}));

import { adminDb } from '@/lib/firebase-admin';
import { sendEmail, unsubscribeLinks } from '@/lib/email';
import { brazilDay, notifyEventChange, notifyPurchase, notifyRefund, retryPending, runAutomations, sendPromotions, sendReminders } from '@/lib/notifications';
import { POST as validateTicket } from '@/app/api/validate-ticket/route';
import { GET as daily } from '@/app/api/cron/daily/route';
import { POST as unsubscribe } from '@/app/api/email/unsubscribe/route';
import { GET as profile } from '@/app/api/profile/[id]/route';
import { GET as organizer } from '@/app/api/organizers/[id]/route';

const DAY = 24 * 60 * 60 * 1000;
const send = jest.fn();
const sent = () => send.mock.calls.map(([, init]) => ({ ...JSON.parse(init.body), key: init.headers['Idempotency-Key'] }));
const reply = (status = 200) => ({ ok: status < 400, status, json: async () => (status < 400 ? { id: 're_1' } : { name: 'validation_error' }) });
const realFetch = global.fetch;
const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(async () => {
  for (const name of ['events', 'tickets', 'users', 'automations', 'emailLog', 'reviews']) {
    const snap = await adminDb.collection(name).get();
    await Promise.all(snap.docs.map((doc) => doc.ref.delete()));
  }
  send.mockReset().mockImplementation(async () => reply());
  global.fetch = ((url: string, init: RequestInit) => (String(url).startsWith('https://api.resend.com') ? send(url, init) : realFetch(url, init))) as typeof fetch;
  await adminDb.doc('events/show').set({ organizerUid: 'org', eventName: 'Show <b>', date: brazilDay(Date.now() + DAY), location: 'Arena', price: 100, tickets: 20, active: true });
  await adminDb.doc('users/ana').set({ name: 'Ana Souza', type: 'person', email: 'ana@tixio.dev' });
  await adminDb.doc('users/org').set({ name: 'Org', type: 'company', description: 'Sobre nós' });
  await adminDb.doc('tickets/pi_1').set({ eventId: 'show', userUid: 'ana', organizerUid: 'org', buyerEmail: 'ana@tixio.dev', buyerName: 'Ana Souza', code: 'ABC123', quantity: 2, price: 200 });
});
afterAll(() => { global.fetch = realFetch; });

it('manda o comprovante com QR Code e avisa o organizador uma vez só', async () => {
  await Promise.all([notifyPurchase('pi_1', 220), notifyPurchase('pi_1', 220)]);
  expect(sent().map((email) => email.to[0]).sort()).toEqual(['ana@tixio.dev', 'org@tixio.dev']);
  const receipt = sent().find((email) => email.to[0] === 'ana@tixio.dev');
  expect(receipt.attachments[0].content_id).toBe('qrcode');
  expect(receipt.html).toContain('Show &lt;b&gt;');
  expect(receipt.html).not.toContain('Show <b>');
});

it('respeita quem desligou os avisos', async () => {
  await adminDb.doc('users/org').update({ preferences: { emailNotifications: false } });
  await adminDb.doc('users/ana').update({ preferences: { eventReminders: false, emailNotifications: false } });
  await notifyPurchase('pi_1', 220);
  await sendReminders();
  await notifyEventChange('show', { date: '2020-01-01', location: 'Arena' });
  expect(sent().map((email) => email.to[0])).toEqual(['ana@tixio.dev']); // só o comprovante
});

it('tenta de novo depois de uma falha e não repete o que já saiu', async () => {
  const email = { key: 'k', to: 'ana@tixio.dev', subject: 's', html: 'h', text: 't' };
  send.mockImplementationOnce(async () => reply(500));
  expect(await sendEmail(email)).toBe('failed');
  expect(await sendEmail(email)).toBe('sent');
  expect(await sendEmail(email)).toBe('duplicate');
  expect(await sendEmail({ ...email, key: 'k2', to: 'cliente.demo@example.com' })).toBe('skipped');
  expect(send).toHaveBeenCalledTimes(2);
});

it('lembra na véspera, uma vez, e só na véspera', async () => {
  await sendReminders(Date.now() - DAY);
  expect(send).not.toHaveBeenCalled();
  await sendReminders();
  await sendReminders();
  expect(send).toHaveBeenCalledTimes(1);
});

it('avisa mudança de data uma vez por mudança', async () => {
  const before = { date: '2020-01-01', location: 'Arena' };
  await notifyEventChange('show', before);
  await notifyEventChange('show', before);
  expect(send).toHaveBeenCalledTimes(1);
  await adminDb.doc('events/show').update({ location: 'Teatro' });
  await notifyEventChange('show', before);
  expect(sent()[1].html).toContain('Teatro');
});

it('manda ofertas só para quem pediu, na quinta, e o descadastro funciona', async () => {
  let thursday = Date.now();
  while (new Date(`${brazilDay(thursday)}T12:00:00Z`).getUTCDay() !== 4) thursday -= DAY;
  await sendPromotions(thursday);
  expect(send).not.toHaveBeenCalled();

  await adminDb.doc('users/ana').update({ preferences: { promotionalEmails: true } });
  await sendPromotions(thursday - DAY);
  expect(send).not.toHaveBeenCalled();
  await sendPromotions(thursday);
  expect(sent()[0].headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');

  const { oneClick } = unsubscribeLinks('ana')!;
  const post = (url: string) => unsubscribe(new Request(url, { method: 'POST' }));
  expect((await post(oneClick.replace('u=ana', 'u=org'))).status).toBe(400);
  expect((await post(oneClick)).status).toBe(200);
  expect((await adminDb.doc('users/ana').get()).data()!.preferences.promotionalEmails).toBe(false);
});

it('executa relatórios e alertas do organizador dono do evento', async () => {
  const base = { eventId: 'show', organizerUid: 'org', active: true };
  await adminDb.doc('automations/r').set({ ...base, type: 'scheduled_report', name: 'Diário', config: { schedule: 'daily', reportType: 'participants', email: 'org@tixio.dev' } });
  await adminDb.doc('automations/a').set({ ...base, type: 'trigger_alert', name: 'Meta', config: { condition: 'sales_reach', conditionValue: '5', action: 'email', actionValue: 'org@tixio.dev' } });
  await adminDb.doc('automations/x').set({ ...base, organizerUid: 'outro', type: 'scheduled_report', name: 'Alheio', config: { schedule: 'daily', reportType: 'participants', email: 'x@tixio.dev' } });
  await runAutomations();
  await runAutomations();
  expect(sent().map((email) => email.subject).sort()).toEqual(['Diário: Show <b>', 'Meta: Show <b>']);
  expect(Buffer.from(sent().find((email) => email.attachments).attachments[0].content, 'base64').toString()).toContain('ana@tixio.dev');
});

it('protege a rotina diária', async () => {
  const call = (authorization?: string) => daily(new Request('http://localhost/api/cron/daily/', { headers: authorization ? { authorization } : {} }));
  expect((await call()).status).toBe(401);
  expect((await call('Bearer errado')).status).toBe(401);
  expect((await call('Bearer segredo-de-teste')).status).toBe(200);
});

it('mostra o perfil só para quem a pessoa escolheu', async () => {
  const see = async (viewer?: string) => profile(new Request('http://localhost', { headers: viewer ? { 'x-test-uid': viewer } : {} }), params('ana'));
  const open = await (await see()).json();
  expect(open).toMatchObject({ name: 'Ana Souza', email: null });

  await adminDb.doc('users/ana').update({ preferences: { profileVisibility: 'organizers', showEmail: true } });
  expect((await see()).status).toBe(404);
  expect((await see('outro')).status).toBe(404);
  expect(await (await see('org')).json()).toMatchObject({ email: 'ana@tixio.dev' });

  await adminDb.doc('users/ana').update({ 'preferences.profileVisibility': 'private' });
  expect((await see('org')).status).toBe(404);
  expect((await see('ana')).status).toBe(200);
});

it('esconde descrição e nome de quem avaliou quando o perfil é privado', async () => {
  await adminDb.doc('reviews/r').set({ organizerUid: 'org', userUid: 'ana', rating: 5, comment: 'Ótimo', eventName: 'Show' });
  const see = async () => (await organizer(new Request('http://localhost/?reviews=1'), params('org'))).json();
  expect((await see()).reviews[0]).toMatchObject({ authorName: 'Ana S.', authorUid: 'ana' });
  await adminDb.doc('users/ana').update({ preferences: { profileVisibility: 'private' } });
  expect((await see()).reviews[0]).toMatchObject({ authorName: 'Cliente Tixio', authorUid: null });
  await adminDb.doc('users/org').update({ preferences: { profileVisibility: 'private' } });
  expect(await see()).toMatchObject({ name: 'Org', description: null });
  expect(await see()).not.toHaveProperty('reviews');
});

it('avisa de novo quando a data volta e muda outra vez', async () => {
  const [a, b] = [brazilDay(Date.now() + DAY), brazilDay(Date.now() + 8 * DAY)];
  for (const [from, to] of [[a, b], [b, a], [a, b]]) {
    await adminDb.doc('events/show').update({ date: to });
    await notifyEventChange('show', { date: from, location: 'Arena' });
  }
  expect(send).toHaveBeenCalledTimes(3);
});

it('refaz no dia seguinte o comprovante e o aviso que falharam', async () => {
  send.mockImplementation(async () => reply(500));
  await adminDb.doc('events/show').update({ location: 'Teatro' });
  await notifyPurchase('pi_1', 220);
  await notifyEventChange('show', { date: (await adminDb.doc('events/show').get()).data()!.date, location: 'Arena' });
  send.mockReset().mockImplementation(async () => reply());

  await retryPending();
  await retryPending();
  const subjects = sent().filter((email) => email.to[0] === 'ana@tixio.dev').map((email) => email.subject);
  expect(subjects).toHaveLength(2);
  expect(sent().find((email) => email.attachments).html).toContain('220,00');
});

it('desiste do e-mail que nunca é aceito, para não travar a fila dos outros', async () => {
  send.mockImplementation(async () => reply(422));
  await notifyPurchase('pi_1', 220);
  await notifyEventChange('show', { date: '2020-01-01', location: 'Arena' });
  for (let day = 0; day < 4; day++) await retryPending();
  const ticket = (await adminDb.doc('tickets/pi_1').get()).data();
  expect(ticket).not.toHaveProperty('receiptPending');
  expect(ticket).not.toHaveProperty('changePending');
  expect(await retryPending()).toBe(0);
});

it('lembra quem comprou mesmo com as vendas desativadas', async () => {
  await adminDb.doc('events/show').update({ active: false });
  await sendReminders();
  expect(send).toHaveBeenCalledTimes(1);
});

it('um cadastro malformado não impede os envios dos outros', async () => {
  const base = { organizerUid: 'org', active: true, type: 'scheduled_report', name: 'Diário' };
  await adminDb.doc('automations/a').set({ ...base, eventId: '', config: { schedule: 'daily', email: 'org@tixio.dev' } });
  await adminDb.doc('automations/b').set({ ...base, eventId: 'show', config: { schedule: 'daily', email: 'org@tixio.dev' } });
  await adminDb.doc('events/ruim').set({ organizerUid: 'org', eventName: 'Ruim', date: brazilDay(Date.now() + 2 * DAY), location: 42, tickets: 5, active: true });
  await runAutomations();
  expect(send).toHaveBeenCalledTimes(1);

  let thursday = Date.now();
  while (new Date(`${brazilDay(thursday)}T12:00:00Z`).getUTCDay() !== 4) thursday -= DAY;
  const preferences = { promotionalEmails: true };
  await adminDb.doc('users/aaa').set({ interests: 'x', city: 'Curitiba', preferences });
  await adminDb.doc('users/ana').update({ interests: ['Música'], city: 'Curitiba', preferences });
  await sendPromotions(thursday);
  expect(sent().map((email) => email.to[0])).toContain('ana@tixio.dev');
});

it('automação de outra pessoa não ocupa o lugar das do organizador, e relatório para depois do evento', async () => {
  const config = { schedule: 'daily', email: 'org@tixio.dev' };
  const base = { eventId: 'show', active: true, type: 'scheduled_report', name: 'Diário', config };
  const batch = adminDb.batch();
  for (let i = 0; i < 210; i++) batch.set(adminDb.doc(`automations/a${i}`), { ...base, organizerUid: 'estranho' });
  batch.set(adminDb.doc('automations/z'), { ...base, organizerUid: 'org' });
  await batch.commit();
  await runAutomations();
  expect(send).toHaveBeenCalledTimes(1);
  await adminDb.doc('events/show').update({ date: brazilDay(Date.now() - 30 * DAY) });
  await runAutomations({ now: Date.now() + DAY });
  expect(send).toHaveBeenCalledTimes(1);
});

it('o alerta de check-ins sai na hora em que a meta é batida', async () => {
  await adminDb.doc('automations/c').set({ eventId: 'show', organizerUid: 'org', active: true, type: 'trigger_alert', name: 'Entrada', config: { condition: 'checkins_reach', conditionValue: '2', action: 'email', actionValue: 'org@tixio.dev' } });
  await validateTicket(new Request('http://localhost/api', { method: 'POST', headers: { 'x-test-uid': 'org' }, body: JSON.stringify({ ticketCode: 'ABC123' }) }));
  for (let i = 0; i < 50 && !send.mock.calls.length; i++) await new Promise((done) => setTimeout(done, 100));
  expect(sent()[0]?.subject).toBe('Entrada: Show <b>');
});

it('o check-in não lê os ingressos do evento por causa de alertas que não dependem dele', async () => {
  await adminDb.doc('automations/a').set({ organizerUid: 'org', eventId: 'show', type: 'trigger_alert', active: true, config: { condition: 'sales_reach', conditionValue: '1', action: 'email', actionValue: 'x@tixio.dev' } });
  const results = await runAutomations({ eventId: 'show', alertsOnly: true, conditions: ['checkins_reach'] });
  expect(results).toEqual([]);
  expect(send).not.toHaveBeenCalled();
});

it('explica por e-mail a compra devolvida', async () => {
  await notifyRefund({ id: 'pi_x', eventId: 'show', email: 'ana@tixio.dev', name: 'Ana', amount: 220 });
  expect(sent()[0].html).toMatch(/devolvid[oa][^]*220,00/);
});

it('informa a nota média do organizador sem expor quem avaliou', async () => {
  for (const [id, rating] of [['a', 5], ['b', 4]] as const) await adminDb.doc(`reviews/${id}`).set({ organizerUid: 'org', userUid: id, rating });
  const data = await (await organizer(new Request('http://localhost/'), params('org'))).json();
  expect(data.rating).toEqual({ average: 4.5, count: 2 });
});
