import { Icon } from "@/components/Icon";

/** Selos de confiança embaixo do botão de compra. */
export function TrustBadges() {
  return (
    <ul className="tx-trust">
      <li><Icon name="lock" size={16} />100% Seguro</li>
      <li><Icon name="shield-check" size={16} />Garantia</li>
      <li><Icon name="headset" size={16} />Suporte</li>
    </ul>
  );
}
