"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { EmptyState } from "@/components/EmptyState";
import { PREDEFINED_CATEGORIES, categoryIcon } from "@/constants";
import { formatEventDate, isEventUpcoming } from "@/utils/dateUtils";
import styles from "./EventList.module.css";

export interface OrganizerEvent {
  id: string;
  eventName?: string;
  location: string;
  date: string;
  price: number;
  tickets: number;
  category?: string;
  description?: string;
  capacity?: number;
  imageUrl?: string;
  active?: boolean;
  draft?: boolean;
}

type EventPatch = Partial<Omit<OrganizerEvent, "id" | "draft">>;

interface EventListProps {
  events: OrganizerEvent[];
  sales: Record<string, { sold: number; revenue: number }>;
  selectedIds: Record<string, boolean>;
  editingId: string | null;
  deletingIds: Record<string, boolean>;
  onSelect: (id: string, checked: boolean) => void;
  onEdit: (id: string | null) => void;
  onUpdate: (id: string, patch: EventPatch) => void;
  onToggleActive: (id: string, active: boolean | undefined) => void;
  onDelete: (id: string) => void;
  onShowAll: () => void;
}

const PAGE_SIZE = 6;

function statusOf(event: OrganizerEvent) {
  if (event.draft) return { label: "Rascunho", className: styles.draft };
  if (!isEventUpcoming(event.date)) return { label: "Encerrado", className: styles.ended };
  if (event.active) return { label: "Ativo", className: styles.active };
  return { label: "Inativo", className: styles.ended };
}

function Thumb({ event }: { event: OrganizerEvent }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={styles.thumb}>
      {event.imageUrl && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={event.imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <Icon name={categoryIcon(event.category)} size={24} />
      )}
    </span>
  );
}

function EditForm({ event, onUpdate, onClose }: { event: OrganizerEvent; onUpdate: EventListProps["onUpdate"]; onClose: () => void }) {
  const text = (key: "eventName" | "location" | "date", label: string, type = "text") => (
    <label className={styles.field}>
      <span>{label}</span>
      <input
        type={type}
        className="form-control"
        defaultValue={event[key] || ""}
        onBlur={(e) => e.target.value !== (event[key] || "") && onUpdate(event.id, { [key]: e.target.value })}
      />
    </label>
  );
  const number = (key: "price" | "tickets" | "capacity", label: string, step?: string) => (
    <label className={styles.field}>
      <span>{label}</span>
      <input
        type="number"
        min="0"
        step={step}
        className="form-control"
        defaultValue={String(event[key] ?? 0)}
        onBlur={(e) => Number(e.target.value) !== (event[key] ?? 0) && onUpdate(event.id, { [key]: Number(e.target.value) })}
      />
    </label>
  );

  return (
    <div className={styles.edit}>
      <div className={styles.fields}>
        {text("eventName", "Nome do evento")}
        <label className={styles.field}>
          <span>Categoria</span>
          <select
            className="form-select"
            defaultValue={event.category || ""}
            onChange={(e) => onUpdate(event.id, { category: e.target.value })}
          >
            {!PREDEFINED_CATEGORIES.some((c) => c === event.category) && (
              <option value={event.category || ""}>{event.category || "Escolha"}</option>
            )}
            {PREDEFINED_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        {text("date", "Data", "date")}
        {text("location", "Local")}
        {number("price", "Preço (R$)", "0.01")}
        {number("tickets", "Ingressos disponíveis")}
        {number("capacity", "Capacidade")}
        <label className={`${styles.field} ${styles.wide}`}>
          <span>Descrição</span>
          <textarea
            className="form-control"
            rows={2}
            defaultValue={event.description || ""}
            onBlur={(e) => e.target.value !== (event.description || "") && onUpdate(event.id, { description: e.target.value })}
          />
        </label>
      </div>
      <div className={styles.editFooter}>
        <span>Cada campo é salvo quando você sai dele.</span>
        <button type="button" className="btn btn-brand" onClick={onClose}>Concluir</button>
      </div>
    </div>
  );
}

export function EventList({
  events, sales, selectedIds, editingId, deletingIds,
  onSelect, onEdit, onUpdate, onToggleActive, onDelete, onShowAll,
}: EventListProps) {
  const [visible, setVisible] = useState(PAGE_SIZE);

  if (events.length === 0) {
    return (
      <EmptyState icon="calendar-x" title="Nenhum evento com este status" text="Escolha outro filtro para ver o restante da sua lista.">
        <button type="button" className="btn btn-secondary" onClick={onShowAll}>Ver todos</button>
      </EmptyState>
    );
  }

  return (
    <>
      <ul className={styles.list}>
        {events.slice(0, visible).map((event) => {
          const status = statusOf(event);
          const name = event.eventName || "Evento sem nome";
          const sold = sales[event.id]?.sold ?? 0;
          const capacity = event.capacity || sold + event.tickets;
          const percent = capacity > 0 ? Math.min(100, Math.round((sold / capacity) * 100)) : 0;
          const editing = editingId === event.id;

          return (
            <li key={event.id} className={styles.item}>
              <div className={styles.row}>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    className="form-check-input m-0"
                    checked={!!selectedIds[event.id]}
                    onChange={(e) => onSelect(event.id, e.target.checked)}
                    aria-label={`Selecionar ${name}`}
                  />
                </label>
                <Thumb event={event} />
                <div className={styles.info}>
                  <h3 className={styles.name} title={name}>{name}</h3>
                  <p className={styles.meta}>
                    <span><Icon name="calendar-days" size={14} />{formatEventDate(event.date)}</span>
                    <span className={styles.place}><Icon name="map-pin" size={14} />{event.location}</span>
                  </p>
                </div>
                <span className={`${styles.status} ${status.className}`}>{status.label}</span>
                <div className={styles.sales}>
                  <span><strong>{sold}</strong> de {capacity} vendidos</span>
                  <span className={styles.bar} aria-hidden="true"><span style={{ transform: `scaleX(${percent / 100})` }} /></span>
                </div>
                <div className={styles.actions}>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    aria-expanded={editing}
                    onClick={() => onEdit(editing ? null : event.id)}
                  >
                    <Icon name={editing ? "chevron-up" : "pencil"} size={16} className="me-2" />
                    {editing ? "Fechar" : "Editar"}
                  </button>
                  <div className="dropdown">
                    <button
                      type="button"
                      className={`btn btn-sm btn-secondary ${styles.more}`}
                      data-bs-toggle="dropdown"
                      data-bs-popper-config='{"strategy":"fixed"}'
                      aria-expanded="false"
                      aria-label={`Mais ações para ${name}`}
                    >
                      <Icon name="ellipsis-vertical" size={18} />
                    </button>
                    <ul className="dropdown-menu dropdown-menu-end">
                      <li>
                        <a className={`dropdown-item ${styles.menuItem}`} href={`/evento/${event.id}`}>
                          <Icon name="eye" size={16} />Ver página do evento
                        </a>
                      </li>
                      <li>
                        <button type="button" className={`dropdown-item ${styles.menuItem}`} onClick={() => onToggleActive(event.id, event.active)}>
                          <Icon name="power" size={16} />{event.active ? "Desativar" : "Ativar"}
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          className={`dropdown-item text-danger ${styles.menuItem}`}
                          onClick={() => onDelete(event.id)}
                          disabled={!!deletingIds[event.id]}
                        >
                          <Icon name="trash-2" size={16} />{deletingIds[event.id] ? "Excluindo..." : "Excluir"}
                        </button>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
              {editing && <EditForm event={event} onUpdate={onUpdate} onClose={() => onEdit(null)} />}
            </li>
          );
        })}
      </ul>
      {events.length > visible && (
        <div className="text-center mt-3">
          <button type="button" className="btn btn-secondary" onClick={() => setVisible(events.length)}>
            Mostrar os {events.length} eventos
          </button>
        </div>
      )}
    </>
  );
}
