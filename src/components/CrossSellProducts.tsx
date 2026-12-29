"use client";

import { useState } from "react";

interface CrossSellProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
  type: "merchandise" | "voucher" | "parking" | "upgrade";
}

interface CrossSellProductsProps {
  eventId: string;
  eventName: string;
  onAddToCart?: (product: CrossSellProduct) => void;
}

// Produtos de exemplo - em produção, viriam do banco de dados
const getDefaultProducts = (eventName: string): CrossSellProduct[] => [
  {
    id: "merch-1",
    name: "Camiseta do Evento",
    description: "Camiseta exclusiva com design do evento",
    price: 49.90,
    type: "merchandise",
  },
  {
    id: "voucher-1",
    name: "Voucher de Bebidas",
    description: "R$ 50 em bebidas no evento",
    price: 50.00,
    type: "voucher",
  },
  {
    id: "parking-1",
    name: "Estacionamento",
    description: "Vaga de estacionamento reservada",
    price: 25.00,
    type: "parking",
  },
];

export function CrossSellProducts({ eventId, eventName, onAddToCart }: CrossSellProductsProps) {
  const [products] = useState<CrossSellProduct[]>(getDefaultProducts(eventName));
  const [addedProducts, setAddedProducts] = useState<Set<string>>(new Set());

  const handleAdd = (product: CrossSellProduct) => {
    setAddedProducts(prev => new Set(prev).add(product.id));
    if (onAddToCart) {
      onAddToCart(product);
    }
  };

  if (products.length === 0) {
    return null;
  }

  return (
    <div className="mb-4">
      <h6 className="mb-3 fw-semibold" style={{ fontSize: "1rem", color: "#495057" }}>
        <i className="fas fa-gift me-2" style={{ color: "#ff7a00" }}></i>
        Complete sua experiência
      </h6>
      <div className="row g-3">
        {products.map((product) => {
          const isAdded = addedProducts.has(product.id);
          const iconMap = {
            merchandise: "fa-tshirt",
            voucher: "fa-ticket-alt",
            parking: "fa-parking",
            upgrade: "fa-star",
          };

          return (
            <div key={product.id} className="col-md-6 col-lg-4">
              <div 
                className="card border-0 shadow-sm h-100"
                style={{ 
                  borderRadius: "16px",
                  transition: "all 0.2s ease",
                  border: isAdded ? "2px solid #ff7a00" : "1px solid #e5e7eb"
                }}
                onMouseEnter={(e) => {
                  if (!isAdded) {
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.1)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isAdded) {
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.05)";
                  }
                }}
              >
                <div 
                  className="d-flex align-items-center justify-content-center"
                  style={{ 
                    height: "150px",
                    background: "linear-gradient(135deg, #f5f5f7 0%, #e5e7eb 100%)",
                    borderRadius: "16px 16px 0 0"
                  }}
                >
                  <i 
                    className={`fas ${iconMap[product.type]}`}
                    style={{ fontSize: "3rem", color: "#9ca3af" }}
                  ></i>
                </div>
                <div className="card-body p-3">
                  <h6 className="mb-2 fw-semibold" style={{ fontSize: "0.95rem", color: "#1d1d1f" }}>
                    {product.name}
                  </h6>
                  <p className="small text-muted mb-3" style={{ fontSize: "0.85rem", minHeight: "40px" }}>
                    {product.description}
                  </p>
                  <div className="d-flex justify-content-between align-items-center">
                    <div className="fw-bold" style={{ color: "#ff7a00", fontSize: "1.1rem" }}>
                      {product.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </div>
                    <button
                      className="btn btn-sm"
                      onClick={() => handleAdd(product)}
                      disabled={isAdded}
                      style={{
                        borderRadius: "12px",
                        padding: "8px 16px",
                        fontWeight: "600",
                        background: isAdded
                          ? "#28a745"
                          : "linear-gradient(135deg, #ff7a00 0%, #ff9500 100%)",
                        color: "#fff",
                        border: "none",
                        boxShadow: isAdded ? "none" : "0 2px 6px rgba(255, 122, 0, 0.3)",
                        transition: "all 0.2s ease",
                      }}
                    >
                      {isAdded ? (
                        <>
                          <i className="fas fa-check me-1"></i>
                          Adicionado
                        </>
                      ) : (
                        <>
                          <i className="fas fa-plus me-1"></i>
                          Adicionar
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

