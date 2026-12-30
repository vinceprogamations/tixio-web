import { Icon, type IconName } from "./Icon";

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  text?: string;
  children?: React.ReactNode;
}

export function EmptyState({ icon = "inbox", title, text, children }: EmptyStateProps) {
  return (
    <div className="tx-empty">
      <span className="tx-empty-icon"><Icon name={icon} size={32} /></span>
      <h3 className="tx-empty-title">{title}</h3>
      {text && <p className="tx-empty-text">{text}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}
