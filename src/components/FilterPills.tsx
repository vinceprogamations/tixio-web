"use client";

interface FilterPillsProps {
  categories: string[];
  selectedCategory: string | null;
  onCategoryChange: (category: string | null) => void;
}

export function FilterPills({ categories, selectedCategory, onCategoryChange }: FilterPillsProps) {
  return (
    <div className="d-flex flex-wrap gap-2 mb-4">
      <button
        className={`btn btn-pill ${selectedCategory === null ? 'btn-pill-active' : 'btn-pill-inactive'}`}
        onClick={() => onCategoryChange(null)}
        style={{
          borderRadius: "20px",
          padding: "8px 16px",
          fontSize: "0.9rem",
          fontWeight: "500",
          border: "1px solid #ff7a00",
          transition: "all 0.2s ease"
        }}
      >
        Todos
      </button>
      
      {categories.map((category) => (
        <button
          key={category}
          className={`btn btn-pill ${selectedCategory === category ? 'btn-pill-active' : 'btn-pill-inactive'}`}
          onClick={() => onCategoryChange(category)}
          style={{
            borderRadius: "20px",
            padding: "8px 16px",
            fontSize: "0.9rem",
            fontWeight: "500",
            border: "1px solid #ff7a00",
            transition: "all 0.2s ease"
          }}
        >
          {category}
        </button>
      ))}
    </div>
  );
}
