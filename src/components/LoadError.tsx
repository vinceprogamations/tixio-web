import { EmptyState } from "@/components/EmptyState";

/** Falha de carregamento: sem isto, a tela ficaria carregando para sempre ou pareceria vazia. */
export function LoadError({ title = "Não conseguimos carregar", onRetry, page = false }: { title?: string; onRetry?: () => void; page?: boolean }) {
  return (
    <div role="alert">
      <EmptyState page={page} icon="wifi-off" title={title} text="Verifique sua conexão e tente de novo.">
        <button type="button" className="btn btn-brand" onClick={onRetry ?? (() => window.location.reload())}>Tentar de novo</button>
      </EmptyState>
    </div>
  );
}
