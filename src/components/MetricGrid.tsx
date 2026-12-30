import { Icon, iconTone, type IconName } from "./Icon";
import styles from "./MetricGrid.module.css";

export interface Metric {
  icon: IconName;
  label: string;
  value: string;
  hint?: string;
}

export function MetricGrid({ metrics }: { metrics: Metric[] }) {
  return (
    <div className={styles.grid} style={{ "--columns": metrics.length } as React.CSSProperties}>
      {metrics.map((metric) => (
        <div key={metric.label} className={`card border-0 ${styles.metric}`} data-tone={iconTone(metric.icon)}>
          <span className={styles.label}><Icon name={metric.icon} size={18} />{metric.label}</span>
          <strong className={styles.value}>{metric.value}</strong>
          {metric.hint && <span className={styles.hint}>{metric.hint}</span>}
        </div>
      ))}
    </div>
  );
}
