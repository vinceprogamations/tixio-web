"use client";

import React, { useState, useEffect, useRef } from "react";

interface SearchSuggestion {
  id: string;
  text: string;
  type: "event" | "location" | "category";
  count?: number;
}

interface SmartSearchProps {
  placeholder?: string;
  onSearch: (query: string) => void;
  onSelect?: (suggestion: SearchSuggestion) => void;
  suggestions?: SearchSuggestion[];
  className?: string;
  debounceMs?: number;
  minChars?: number;
}

export function SmartSearch({
  placeholder = "Buscar...",
  onSearch,
  onSelect,
  suggestions = [],
  className = "",
  debounceMs = 300,
  minChars = 2
}: SmartSearchProps) {
  const [query, setQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const onSearchRef = useRef(onSearch);
  const minCharsRef = useRef(minChars);

  // Keep refs in sync with latest props without changing effect deps length
  useEffect(() => { onSearchRef.current = onSearch; }, [onSearch]);
  useEffect(() => { minCharsRef.current = minChars; }, [minChars]);

  // Manual submit only: no auto search while typing

  const meetsThreshold = (query || '').trim().length >= minCharsRef.current;
  const filteredSuggestions = meetsThreshold
    ? suggestions.filter(suggestion =>
        suggestion.text.toLowerCase().includes(query.toLowerCase())
      )
    : [];

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Submit on Enter even without suggestions
    if (e.key === "Enter") {
      const threshold = (query || '').trim().length >= minCharsRef.current;
      if (selectedIndex < 0 && threshold) {
        e.preventDefault();
        onSearchRef.current(query);
        setShowSuggestions(false);
        return;
      }
    }
    if (!showSuggestions || filteredSuggestions.length === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedIndex(prev => 
          prev < filteredSuggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedIndex(prev => 
          prev > 0 ? prev - 1 : filteredSuggestions.length - 1
        );
        break;
      case "Enter":
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < filteredSuggestions.length) {
          handleSelectSuggestion(filteredSuggestions[selectedIndex]);
        }
        break;
      case "Escape":
        setShowSuggestions(false);
        setSelectedIndex(-1);
        break;
    }
  };

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setQuery(suggestion.text);
    setShowSuggestions(false);
    setSelectedIndex(-1);
    onSelect?.(suggestion);
    inputRef.current?.blur();
  };

  const getSuggestionIcon = (type: string) => {
    switch (type) {
      case "event":
        return (
          <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
            <path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z" />
          </svg>
        );
      case "location":
        return (
          <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
          </svg>
        );
      case "category":
        return (
          <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        );
      default:
        return null;
    }
  };

  return (
    <div className={`position-relative ${className}`}>
      <div className="input-group">
        <input
          ref={inputRef}
          type="text"
          className="form-control"
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowSuggestions(true);
            setSelectedIndex(-1);
          }}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => {
            // Delay to allow clicking on suggestions
            setTimeout(() => setShowSuggestions(false), 200);
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          className="btn btn-outline-secondary"
          type="button"
          onClick={() => {
            if (meetsThreshold) onSearch(query);
          }}
          disabled={!meetsThreshold}
        >
          <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
            <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
          </svg>
        </button>
      </div>

      {showSuggestions && meetsThreshold && filteredSuggestions.length > 0 && (
        <div className="dropdown-menu show w-100" style={{ maxHeight: "300px", overflowY: "auto" }}>
          {filteredSuggestions.map((suggestion, index) => (
            <button
              key={suggestion.id}
              className={`dropdown-item d-flex align-items-center ${
                index === selectedIndex ? "active" : ""
              }`}
              onClick={() => handleSelectSuggestion(suggestion)}
              onMouseEnter={() => setSelectedIndex(index)}
            >
              {getSuggestionIcon(suggestion.type)}
              <span className="ms-2">{suggestion.text}</span>
              {suggestion.count && (
                <span className="badge bg-secondary ms-auto">{suggestion.count}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Hook para gerar sugestões baseadas em dados
export function useSearchSuggestions(data: any[], fields: string[]) {
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);

  useEffect(() => {
    if (!data || data.length === 0) {
      setSuggestions([]);
      return;
    }

    const suggestionMap = new Map<string, { count: number; type: string }>();

    data.forEach(item => {
      fields.forEach(field => {
        const value = item[field];
        if (value && typeof value === "string") {
          const words = value.toLowerCase().split(/\s+/);
          words.forEach(word => {
            if (word.length > 2) {
              const key = word;
              const existing = suggestionMap.get(key);
              suggestionMap.set(key, {
                count: (existing?.count || 0) + 1,
                type: field
              });
            }
          });
        }
      });
    });

    const newSuggestions: SearchSuggestion[] = Array.from(suggestionMap.entries())
      .map(([text, { count, type }]) => ({
        id: text,
        text,
        type: type as "event" | "location" | "category",
        count
      }))
      .sort((a, b) => (b.count || 0) - (a.count || 0))
      .slice(0, 10);

    setSuggestions(newSuggestions);
  }, [data.length, fields.join(',')]);

  return suggestions;
}
