import { Icon, type IconName } from "./Icon";

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  text?: string;
  children?: React.ReactNode;
  /** Quando ocupa a página toda, o título é o h1 dela. Dentro de uma seção, a seção já tem o próprio título. */
  page?: boolean;
}

export function EmptyState({ icon = "inbox", title, text, children, page = false }: EmptyStateProps) {
  const Title = page ? "h1" : "p";
  return (
    <div className="tx-empty">
      <span className="tx-empty-icon"><Icon name={icon} size={32} /></span>
      <Title className="tx-empty-title">{title}</Title>
      {text && <p className="tx-empty-text">{text}</p>}
      {children && <div className="d-flex flex-wrap justify-content-center gap-2 mt-3">{children}</div>}
    </div>
  );
}
