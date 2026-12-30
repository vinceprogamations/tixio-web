export interface DisplayPreferences {
  language: "pt-BR" | "en-US" | "es-ES";
  dateFormat: "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";
  currency: "BRL" | "USD" | "EUR";
  allowDataCollection: boolean;
}

export const DEFAULT_PREFERENCES: DisplayPreferences = { language: "pt-BR", dateFormat: "DD/MM/YYYY", currency: "BRL", allowDataCollection: true };
const KEY = "tixio-preferencias";
const HISTORY_KEY = "searchHistory";

/** Cópia local das preferências da conta, para a tela já abrir do jeito certo. */
export function readPreferences(): DisplayPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

/** Guarda as preferências e diz se o idioma mudou, o que pede recarregar a página. */
export function storePreferences(next?: Partial<DisplayPreferences>): boolean {
  const before = readPreferences().language;
  const { language, dateFormat, currency, allowDataCollection } = { ...DEFAULT_PREFERENCES, ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify({ language, dateFormat, currency, allowDataCollection }));
  } catch {
    return false;
  }
  return before !== language;
}

export function readSearchHistory(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((item) => typeof item === "string").slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function rememberSearch(term: string) {
  const text = term.trim();
  if (text.length < 2 || !readPreferences().allowDataCollection) return;
  const others = readSearchHistory().filter((item) => item.toLowerCase() !== text.toLowerCase());
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([text, ...others].slice(0, 8)));
  } catch {}
}

export function clearSearchHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {}
}
