"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { readSearchHistory, rememberSearch } from "@/utils/preferences";
import { Icon } from "./Icon";
import styles from "./SmartSearch.module.css";

export interface SearchSuggestion {
  text: string;
  type: "event" | "location" | "recent";
}

interface SmartSearchProps {
  placeholder?: string;
  /** Busca que já está valendo, por exemplo a que veio na URL. */
  value?: string;
  onSearch: (query: string) => void;
  suggestions?: SearchSuggestion[];
}

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function SmartSearch({ placeholder = "Buscar...", value = "", onSearch, suggestions = [] }: SmartSearchProps) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [selected, setSelected] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => setQuery(value), [value]);

  const term = normalize(query.trim());
  const matches: SearchSuggestion[] = !term
    ? recent.map((text) => ({ text, type: "recent" }))
    : term.length < 2 ? [] : suggestions.filter((s) => normalize(s.text).includes(term)).slice(0, 6);
  const showList = open && matches.length > 0;

  const submit = (text: string) => {
    setQuery(text);
    setOpen(false);
    setSelected(-1);
    rememberSearch(text);
    onSearch(text.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") setOpen(false);
    if (!showList) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setSelected((i) => (i + step + matches.length) % matches.length);
    }
  };

  return (
    <form
      role="search"
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        submit(showList && selected >= 0 ? matches[selected].text : query);
      }}
    >
      <Icon name="search" size={20} className={styles.icon} />
      <input
        ref={inputRef}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        className={styles.input}
        placeholder={placeholder}
        aria-label="Buscar eventos"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && selected >= 0 ? `${listId}-${selected}` : undefined}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setSelected(-1);
        }}
        onFocus={() => {
          setRecent(readSearchHistory());
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
      />
      {query && (
        <button
          type="button"
          className={styles.clear}
          aria-label="Limpar busca"
          onClick={() => {
            submit("");
            inputRef.current?.focus();
          }}
        >
          <Icon name="x" size={16} />
        </button>
      )}
      <button type="submit" className="btn btn-brand">Buscar</button>

      <ul id={listId} role="listbox" aria-label="Sugestões" className={styles.list} hidden={!showList}>
        {matches.map((s, i) => (
          <li
            key={`${s.type}-${s.text}`}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === selected}
            className={styles.option}
            // mousedown, e não click: roda antes de o campo perder o foco e fechar a lista
            onMouseDown={(e) => {
              e.preventDefault();
              submit(s.text);
            }}
          >
            <Icon name={s.type === "event" ? "calendar-days" : s.type === "recent" ? "history" : "map-pin"} size={16} />
            {s.text}
          </li>
        ))}
      </ul>
    </form>
  );
}

/** Nomes de eventos e cidades, sem repetir. */
export function useSearchSuggestions(events: Array<{ eventName?: string; location?: string }>) {
  return useMemo<SearchSuggestion[]>(() => {
    const names = new Set(events.map((e) => e.eventName?.trim()).filter(Boolean) as string[]);
    const cities = new Set(events.map((e) => e.location?.split(",")[0].trim()).filter(Boolean) as string[]);
    return [
      ...[...names].map((text) => ({ text, type: "event" as const })),
      ...[...cities].map((text) => ({ text, type: "location" as const })),
    ];
  }, [events]);
}
