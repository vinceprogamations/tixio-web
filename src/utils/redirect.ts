/** Endereço de login que devolve a pessoa para a página em que ela está. */
export const loginUrl = () => `/login/?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;

/** Só aceita destino dentro do site: um link com outro endereço poderia levar a uma página falsa depois do login. */
export function safeRedirect(value: string | null): string | null {
  if (!value?.startsWith("/")) return null;
  const site = "https://tixio.invalid";
  try {
    const url = new URL(value, site);
    return url.origin === site && !url.pathname.startsWith("/login") ? url.pathname + url.search + url.hash : null;
  } catch {
    return null; // "//" e outros endereços que nem dá para ler
  }
}
