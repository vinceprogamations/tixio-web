import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/Icon";

export interface PublicReview {
  rating: number;
  comment: string | null;
  eventName: string | null;
  eventId?: string;
  authorName?: string;
  authorPhoto?: string | null;
  authorUid?: string | null;
}

export function ReviewList({ reviews }: { reviews: PublicReview[] }) {
  return (
    <ul className="list-unstyled d-grid gap-3 m-0" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))" }}>
      {reviews.map((review, index) => (
        <li key={index} className="card p-3 gap-2">
          <span className="d-flex gap-1" role="img" aria-label={`Nota ${review.rating} de 5`}>
            {[1, 2, 3, 4, 5].map((star) => <Icon key={star} name="star" size={18} filled={star <= review.rating} />)}
          </span>
          {review.comment && <p className="mb-0">{review.comment}</p>}
          {review.eventName && (review.eventId
            ? <Link href={`/evento/${review.eventId}`} className="small">{review.eventName}</Link>
            : <small className="text-muted">{review.eventName}</small>)}
          {review.authorName && (
            <span className="d-flex align-items-center gap-2 mt-auto pt-2">
              <Avatar src={review.authorPhoto ?? undefined} name={review.authorName} size={32} shape="circle" />
              {review.authorUid ? <Link href={`/perfil/${review.authorUid}`}>{review.authorName}</Link> : <span className="text-muted">{review.authorName}</span>}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
