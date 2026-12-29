"use client";

import { useState, useRef, useEffect } from "react";
import styles from "./CategoryPills.module.css";

interface CategoryPillsProps {
  categories: readonly string[];
  selectedCategories: string[];
  onCategoryToggle: (category: string) => void;
  className?: string;
}

export function CategoryPills({ 
  categories, 
  selectedCategories, 
  onCategoryToggle,
  className = ""
}: CategoryPillsProps) {
  const [showScrollLeft, setShowScrollLeft] = useState(false);
  const [showScrollRight, setShowScrollRight] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const checkScrollButtons = () => {
    if (scrollContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
      setShowScrollLeft(scrollLeft > 0);
      setShowScrollRight(scrollLeft < scrollWidth - clientWidth - 1);
    }
  };

  useEffect(() => {
    checkScrollButtons();
    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener('scroll', checkScrollButtons);
      return () => container.removeEventListener('scroll', checkScrollButtons);
    }
  }, []);

  const scrollLeft = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: -200, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: 200, behavior: 'smooth' });
    }
  };

  return (
    <div className={`${styles.categoryPillsContainer} ${className}`}>
      <div className={styles.pillsWrapper}>
        {/* Scroll Left Button */}
        {showScrollLeft && (
          <button 
            className={`${styles.scrollButton} ${styles.scrollLeft}`}
            onClick={scrollLeft}
            aria-label="Rolar para esquerda"
          >
            <i className="fas fa-chevron-left"></i>
          </button>
        )}

        {/* Pills Container */}
        <div 
          ref={scrollContainerRef}
          className={styles.pillsContainer}
        >
          {categories.map((category) => {
            const isSelected = selectedCategories.includes(category);
            return (
              <button
                key={category}
                className={`${styles.categoryPill} ${isSelected ? styles.active : ''}`}
                onClick={() => onCategoryToggle(category)}
                aria-pressed={isSelected}
                aria-label={`Filtrar por ${category}`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Scroll Right Button */}
        {showScrollRight && (
          <button 
            className={`${styles.scrollButton} ${styles.scrollRight}`}
            onClick={scrollRight}
            aria-label="Rolar para direita"
          >
            <i className="fas fa-chevron-right"></i>
          </button>
        )}
      </div>
    </div>
  );
}
