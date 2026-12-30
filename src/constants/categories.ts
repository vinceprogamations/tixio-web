import type { IconName } from "@/components/Icon";

export const PREDEFINED_CATEGORIES = [
  "Música",
  "Arte",
  "Esportes",
  "Tecnologia",
  "Teatro",
  "Gastronomia",
  "Educação",
  "Negócios",
  "Saúde",
  "Outros",
] as const;

export type Category = typeof PREDEFINED_CATEGORIES[number];

const CATEGORY_ICONS: Record<Category, IconName> = {
  "Música": "music",
  "Arte": "palette",
  "Esportes": "trophy",
  "Tecnologia": "cpu",
  "Teatro": "drama",
  "Gastronomia": "utensils-crossed",
  "Educação": "graduation-cap",
  "Negócios": "briefcase",
  "Saúde": "heart-pulse",
  "Outros": "layout-grid",
};

export function categoryIcon(category?: string): IconName {
  return CATEGORY_ICONS[category as Category] ?? "layout-grid";
}
