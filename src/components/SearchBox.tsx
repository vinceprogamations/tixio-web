"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import styles from "./SearchBox.module.css";

interface SearchBoxProps {
  placeholder?: string;
  onSearch?: (query: string) => void;
  className?: string;
}

export function SearchBox({ 
  placeholder = "Buscar eventos, locais ou categorias...", 
  onSearch,
  className = ""
}: SearchBoxProps) {
  const [query, setQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSearch = (searchQuery: string) => {
    if (searchQuery.trim()) {
      if (onSearch) {
        onSearch(searchQuery);
      } else {
        router.push(`/evento?search=${encodeURIComponent(searchQuery)}`);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(query);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch(query);
    }
  };

  // Focus management for keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'f') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className={`${styles.searchBoxContainer} ${className}`}>
      <form onSubmit={handleSubmit} className={styles.searchForm}>
        <div className={styles.searchInputWrapper}>
          <div className={styles.searchIcon}>
            <i className="fas fa-search"></i>
          </div>
          
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch(query);
              }
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={placeholder}
            className={`${styles.searchInput} ${isFocused ? styles.focused : ''}`}
            aria-label="Buscar eventos"
            inputMode="search"
          />
        </div>
      </form>
      
      {/* Quick suggestions - Scroll horizontal */}
      <div className={styles.suggestions}>
        {[
          { label: 'Pop', query: 'Pop' },
          { label: 'Gratuitos', query: 'gratuito' },
          { label: 'Próxima semana', query: 'proxima semana' },
        ].map((suggestion) => (
          <button
            key={suggestion.label}
            className={styles.suggestionPill}
            onClick={() => {
              setQuery(suggestion.query);
              handleSearch(suggestion.query);
            }}
            aria-label={`Buscar por ${suggestion.label}`}
            type="button"
          >
            {suggestion.label}
          </button>
        ))}
      </div>
    </div>
  );
}
