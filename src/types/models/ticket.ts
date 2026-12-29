export interface TicketData {
  id: string;
  userUid: string;
  eventId: string;
  organizerUid: string;
  quantity: number;
  code: string;
  paymentIntentId: string;
  status: string;
  createdAt?: unknown;
  buyerName?: string | null;
  buyerEmail?: string | null;
  buyerCpf?: string | null;
  checkedIn?: boolean;
  checkedInAt?: unknown;
  checkedInBy?: string;
}

