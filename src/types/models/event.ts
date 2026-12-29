import { AgeRating } from "@/components/AgeRatingBadge";

export interface EventData {
  id: string;
  organizerUid?: string;
  organizerName?: string;
  eventName?: string;
  location: string;
  date: string;
  price: number;
  tickets: number;
  category?: string;
  categories?: string[];
  imageUrl?: string;
  description?: string;
  latitude?: number | string;
  longitude?: number | string;
  active?: boolean;
  draft?: boolean;
  feePercent?: number;
  ageRating?: AgeRating;
  ageRatingReason?: string;
  ticketTypes?: TicketType[];
  capacity?: number;
  _createdAtMs?: number;
}

export interface TicketType {
  id: string;
  label: string;
  price: number;
  tickets?: number;
}

export interface EventFilters {
  searchText: string;
  selectedCategories: string[];
  minPrice: string;
  maxPrice: string;
  date: string;
  sort: "recent" | "price-asc" | "price-desc" | "name-asc" | "name-desc";
  ageRating?: AgeRating | "";
}

