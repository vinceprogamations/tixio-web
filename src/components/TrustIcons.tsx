"use client";
import { Icon, type IconName } from "@/components/Icon";

interface TrustIconProps {
  icon: string;
  text: string;
  description?: string;
}

function TrustIcon({ icon, text, description }: TrustIconProps) {
  return (
    <div className="d-flex align-items-center gap-2 text-muted">
      <Icon name={icon as IconName} size={20}  />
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
            icon="shield-check" 
            text="100% Seguro" 
            description="Pagamento protegido"
          />
        </div>
        <div className="col-4">
          <TrustIcon 
            icon="circle-check" 
            text="Garantia" 
            description="Ingressos válidos"
          />
        </div>
        <div className="col-4">
          <TrustIcon 
            icon="headset" 
            text="Suporte" 
            description="24/7 disponível"
          />
        </div>
      </div>
    </div>
  );
}
