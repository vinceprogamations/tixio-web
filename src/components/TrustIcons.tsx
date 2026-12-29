"use client";

interface TrustIconProps {
  icon: string;
  text: string;
  description?: string;
}

function TrustIcon({ icon, text, description }: TrustIconProps) {
  return (
    <div className="d-flex align-items-center gap-2 text-muted">
      <i className={`${icon} text-success`} style={{ fontSize: "1.2rem" }}></i>
      <div>
        <div className="small fw-600">{text}</div>
        {description && <div className="small" style={{ fontSize: "0.75rem" }}>{description}</div>}
      </div>
    </div>
  );
}

export function TrustIcons() {
  return (
    <div className="trust-icons">
      <div className="row g-3">
        <div className="col-4">
          <TrustIcon 
            icon="fas fa-shield-alt" 
            text="100% Seguro" 
            description="Pagamento protegido"
          />
        </div>
        <div className="col-4">
          <TrustIcon 
            icon="fas fa-check-circle" 
            text="Garantia" 
            description="Ingressos válidos"
          />
        </div>
        <div className="col-4">
          <TrustIcon 
            icon="fas fa-headset" 
            text="Suporte" 
            description="24/7 disponível"
          />
        </div>
      </div>
    </div>
  );
}
