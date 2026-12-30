"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { categoryIcon } from "@/constants";
import styles from "./CategoryPills.module.css";

interface CategoryPillsProps {
  categories: readonly string[];
  selectedCategories: string[];
  onCategoryToggle: (category: string) => void;
}

/** Faixa de categorias, a mesma no início e na lista. Rola de lado quando não cabe. */
export function CategoryPills({ categories, selectedCategories, onCategoryToggle }: CategoryPillsProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft < el.scrollWidth - el.clientWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const scroll = (direction: 1 | -1) => ref.current?.scrollBy({ left: direction * 240, behavior: "smooth" });

  return (
    <div className={styles.wrapper}>
      <div
        ref={ref}
        className={`chip-group ${styles.track}`}
        data-left={edges.left || undefined}
        data-right={edges.right || undefined}
        role="group"
        aria-label="Filtrar por categoria"
      >
        {categories.map((category) => {
          const active = selectedCategories.includes(category);
          return (
            <button
              key={category}
              type="button"
              className={`chip ${active ? "active" : ""}`}
              onClick={() => onCategoryToggle(category)}
              aria-pressed={active}
            >
              <Icon name={categoryIcon(category)} size={16} />
              {category}
            </button>
          );
        })}
      </div>
      {edges.left && (
        <button type="button" className={`${styles.arrow} ${styles.left}`} onClick={() => scroll(-1)} aria-label="Ver categorias anteriores">
          <Icon name="chevron-left" size={20} />
        </button>
      )}
      {edges.right && (
        <button type="button" className={`${styles.arrow} ${styles.right}`} onClick={() => scroll(1)} aria-label="Ver mais categorias">
          <Icon name="chevron-right" size={20} />
        </button>
      )}
    </div>
  );
}
