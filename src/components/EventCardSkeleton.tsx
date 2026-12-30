import { Skeleton } from "./Skeleton";
import styles from "./EventCard.module.css";

/** Mesma forma do EventCard, para nada pular quando os eventos chegam. */
export function EventCardSkeleton() {
  return (
    <div className={`card ${styles.card}`} data-seen="" aria-hidden="true">
      <Skeleton height="auto" rounded={false} style={{ aspectRatio: "16 / 10" }} />
      <div className={styles.body}>
        <Skeleton width="40%" height={16} className="mb-2" />
        <Skeleton width="85%" height={20} className="mb-2" />
        <Skeleton width="60%" height={16} className="mb-4" />
        <div className={styles.footer}><Skeleton width="45%" height={24} /></div>
        <Skeleton height={44} className="mt-3" />
      </div>
    </div>
  );
}

export function EventGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div aria-busy="true">
      <p role="status" className="visually-hidden">Carregando eventos</p>
      <div className="events-grid">
        {Array.from({ length: count }, (_, i) => <EventCardSkeleton key={i} />)}
      </div>
    </div>
  );
}
