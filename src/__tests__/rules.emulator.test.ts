import { readFileSync } from 'fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';

let env: RulesTestEnvironment;
const as = (uid: string) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-tixio-rules', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'events/e'), { organizerUid: 'org', active: true });
    await setDoc(doc(db, 'tickets/t'), { organizerUid: 'org', userUid: 'ana', code: 'abc' });
    await setDoc(doc(db, 'users/ana'), { name: 'Ana', email: 'ana@example.com' });
    await setDoc(doc(db, 'cupons/c'), { organizerUid: 'org', codigo: 'DEZ' });
  });
});
afterAll(() => env.cleanup());

it('visitante só lê a vitrine', async () => {
  await assertSucceeds(getDocs(collection(anon(), 'events')));
  for (const name of ['users', 'tickets', 'cupons', 'promoters', 'feedback', 'validationAttempts']) {
    await assertFails(getDocs(collection(anon(), name)));
  }
  await assertFails(getDocs(query(collection(anon(), 'tickets'), where('code', '==', 'abc'))));
});

it('comprador e organizador leem só os próprios ingressos', async () => {
  await assertSucceeds(getDocs(query(collection(as('ana'), 'tickets'), where('userUid', '==', 'ana'))));
  await assertSucceeds(getDocs(query(collection(as('org'), 'tickets'), where('organizerUid', '==', 'org'))));
  await assertFails(getDoc(doc(as('bia'), 'tickets/t')));
  await assertFails(getDocs(collection(as('ana'), 'tickets')));
});

it('ninguém cria nem altera ingresso pelo navegador', async () => {
  await assertFails(addDoc(collection(as('ana'), 'tickets'), { userUid: 'ana', organizerUid: 'org' }));
  await assertFails(updateDoc(doc(as('org'), 'tickets/t'), { status: 'ativo' }));
});

it('só o organizador altera o evento, sem trocar o dono', async () => {
  await assertSucceeds(updateDoc(doc(as('org'), 'events/e'), { active: false }));
  await assertFails(updateDoc(doc(as('bia'), 'events/e'), { price: 1 }));
  await assertFails(updateDoc(doc(as('org'), 'events/e'), { organizerUid: 'bia' }));
});

it('perfil é privado e não pode se passar por convidado', async () => {
  await assertSucceeds(getDoc(doc(as('ana'), 'users/ana')));
  await assertFails(getDoc(doc(as('bia'), 'users/ana')));
  await assertFails(setDoc(doc(as('bia'), 'users/bia'), { status: 'guest', email: 'ana@example.com' }));
});

it('favoritos são de cada pessoa', async () => {
  const mine = doc(as('ana'), 'favorites/ana_e');
  await assertSucceeds(getDoc(mine));
  await assertSucceeds(setDoc(mine, { userId: 'ana', eventId: 'e' }));
  await assertFails(getDoc(doc(as('bia'), 'favorites/ana_e')));
  await assertSucceeds(deleteDoc(mine));
});

it('avaliação só entra pelo servidor, e cada pessoa lê a própria', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'reviews/r'), { userUid: 'ana', organizerUid: 'org', rating: 5 }); });
  await assertFails(addDoc(collection(as('ana'), 'reviews'), { userUid: 'ana', organizerUid: 'org', rating: 1 }));
  await assertSucceeds(getDocs(query(collection(as('ana'), 'reviews'), where('userUid', '==', 'ana'))));
  await assertFails(getDocs(collection(anon(), 'reviews')));
});

it('recusa evento com campos que quebrariam a vitrine', async () => {
  const event = { organizerUid: 'org', eventName: 'Show', date: '2027-01-10', location: 'Arena', price: 50, tickets: 10, active: true, draft: false };
  const create = (extra: object) => addDoc(collection(as('org'), 'events'), { ...event, ...extra });
  await assertSucceeds(create({ ticketTypes: [{ id: 'a' }], categories: ['Música'], feePercent: 10 }));
  await assertSucceeds(addDoc(collection(as('org'), 'events'), { organizerUid: 'org', active: false, draft: true }));
  for (const extra of [{ date: 123 }, { date: 'amanhã' }, { location: 7 }, { eventName: {} }, { price: -1 }, { price: '50' }, { tickets: -5 }, { categories: 'x' }, { ticketTypes: 'x' }, { feePercent: 500 }]) {
    await assertFails(create(extra));
  }
  await assertFails(updateDoc(doc(as('org'), 'events/e'), { date: 123 }));
});

it('excluir evento passa pelo servidor, que confere se há ingressos vendidos', async () => {
  await assertFails(deleteDoc(doc(as('org'), 'events/e')));
});
