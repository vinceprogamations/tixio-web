import type { DocumentData } from "firebase-admin/firestore";
import { brazilDay } from "@/lib/brazil-day";

/** Alteração recusada, com a explicação para o organizador. */
export class EventEditError extends Error {}

interface TicketType { id: string; label?: string; price?: number; tickets?: number }

const TEXT_LIMITS: Record<string, [min: number, max: number]> = {
  eventName: [3, 200], location: [3, 300], category: [1, 60], description: [0, 5000], imageUrl: [0, 1000],
};
const validDay = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

function price(value: unknown) {
  if (typeof value !== "number" || !(value > 0) || value > 1_000_000) throw new EventEditError("O preço precisa ser maior que zero");
  return value;
}
function wholeNumber(value: unknown, label: string) {
  if (!Number.isInteger(value) || Math.abs(value as number) > 1_000_000) throw new EventEditError(`${label}: use um número inteiro`);
  return value as number;
}
const add = (current: unknown, delta: number) => Math.max(0, Number(current || 0) + delta);

/**
 * Calcula o que muda no evento. O estoque chega como diferença ("mais 10"), e não como total,
 * para não devolver à venda os ingressos comprados enquanto o formulário estava aberto.
 */
export function editEvent(event: DocumentData, input: Record<string, unknown>): DocumentData {
  const patch: DocumentData = {};

  for (const [field, [min, max]] of Object.entries(TEXT_LIMITS)) {
    if (input[field] === undefined) continue;
    const value = typeof input[field] === "string" ? input[field].trim() : null;
    if (value === null || value.length < min || value.length > max) throw new EventEditError(`Preencha o campo com ${min} a ${max} letras`);
    patch[field] = value;
  }
  if (patch.category !== undefined && Array.isArray(event.categories)) {
    const renamed = event.categories.map((name: string) => (name === event.category ? patch.category : name));
    patch.categories = [...new Set([patch.category, ...renamed])];
  }
  if (input.date !== undefined) {
    if (!validDay(input.date)) throw new EventEditError("Escolha uma data válida");
    patch.date = input.date;
  }
  if (input.capacity !== undefined) {
    patch.capacity = wholeNumber(input.capacity, "Capacidade");
    if (patch.capacity < 0) throw new EventEditError("A capacidade não pode ser negativa");
  }

  const types: TicketType[] = Array.isArray(event.ticketTypes) ? event.ticketTypes.map((type: TicketType) => ({ ...type })) : [];
  if (input.price !== undefined) patch.price = price(input.price);
  if (input.ticketsDelta !== undefined) patch.tickets = add(event.tickets, wholeNumber(input.ticketsDelta, "Ingressos"));

  if (types.length === 1) {
    // Com um tipo só, o preço e o estoque do evento são os dele: é o tipo que o checkout cobra
    if (patch.price !== undefined) types[0].price = patch.price;
    if (patch.tickets !== undefined && types[0].tickets !== undefined) types[0].tickets = add(types[0].tickets, input.ticketsDelta as number);
  }
  if (input.ticketTypes !== undefined) {
    if (!Array.isArray(input.ticketTypes)) throw new EventEditError("Tipo de ingresso inválido");
    for (const change of input.ticketTypes) {
      const type = types.find((item) => item.id === change?.id);
      if (!type) throw new EventEditError("Tipo de ingresso inválido");
      if (change.price !== undefined) {
        type.price = price(change.price);
        if (type === types[0]) patch.price = type.price; // o preço da vitrine é o do primeiro tipo
      }
      if (change.ticketsDelta !== undefined) {
        const delta = wholeNumber(change.ticketsDelta, "Ingressos");
        type.tickets = add(type.tickets, delta);
        // O estoque do evento é o teto de todos os tipos: sobe para caber o que foi somado, e nunca além disso
        const total = patch.tickets ?? Number(event.tickets || 0);
        patch.tickets = Math.min(total + Math.max(0, delta), Math.max(total, type.tickets));
      }
    }
  }
  if (types.length > 0 && (patch.price !== undefined || patch.tickets !== undefined || input.ticketTypes !== undefined)) patch.ticketTypes = types;

  if (input.active !== undefined) {
    if (typeof input.active !== "boolean") throw new EventEditError("Status inválido");
    patch.active = input.active;
  }
  if (input.publish === true) {
    const next = { ...event, ...patch };
    const missing = [
      !next.eventName && "nome",
      (!validDay(next.date) || next.date < brazilDay()) && "uma data a partir de hoje",
      !next.location && "local",
      !(Number(next.price) > 0 && types.every((type) => type.price === undefined || Number(type.price) > 0)) && "preço",
      !(Number(next.tickets) > 0) && "ingressos disponíveis",
    ].filter(Boolean);
    if (missing.length > 0) throw new EventEditError(`Para publicar, falta preencher: ${missing.join(", ")}`);
    Object.assign(patch, { draft: false, active: true });
  }

  if (Object.keys(patch).length === 0) throw new EventEditError("Nada para alterar");
  return patch;
}
