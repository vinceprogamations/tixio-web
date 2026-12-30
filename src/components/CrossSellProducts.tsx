"use client";

import { Icon, type IconName } from "@/components/Icon";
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
      <h6 className="mb-3 fw-semibold" style={{ fontSize: "1rem", color: "var(--text-secondary)" }}>
        <Icon name="gift" className="me-2" />
        Complete sua experiência
      </h6>
      <div className="row g-3">
        {products.map((product) => {
          const isAdded = addedProducts.has(product.id);
          const iconMap = {
            merchandise: "shirt",
            voucher: "ticket",
            parking: "square-parking",
            upgrade: "star",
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
              >
                <div 
                  className="d-flex align-items-center justify-content-center"
                  style={{ 
                    height: "150px",
                    background: "var(--brand-soft)",
                    borderRadius: "16px 16px 0 0"
                  }}
                >
                  <Icon name={iconMap[product.type] as IconName} size={40} />
                </div>
                <div className="card-body p-3">
                  <h6 className="mb-2 fw-semibold" style={{ fontSize: "0.95rem", color: "var(--text-primary)" }}>
                    {product.name}
                  </h6>
                  <p className="small text-muted mb-3" style={{ fontSize: "0.85rem", minHeight: "40px" }}>
                    {product.description}
                  </p>
                  <div className="d-flex justify-content-between align-items-center">
                    <div className="fw-bold" style={{ color: "var(--brand-text)", fontSize: "1.1rem" }}>
                      {product.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </div>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleAdd(product)}
                      disabled={isAdded}
                      style={{
                        background: isAdded
                          ? "var(--success)"
                          : "var(--action)",
                      }}
                    >
                      {isAdded ? (
                        <>
                          <Icon name="check" className="me-1" />
                          Adicionado
                        </>
                      ) : (
                        <>
                          <Icon name="plus" className="me-1" />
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

