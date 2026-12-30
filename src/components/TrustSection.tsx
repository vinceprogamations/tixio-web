import { Icon, type IconName } from "@/components/Icon";
import styles from "./TrustSection.module.css";

const ITEMS: Array<{ icon: IconName; title: string; text: string }> = [
  { icon: "lock", title: "Compra Segura", text: "Seus dados e pagamentos protegidos com criptografia SSL" },
  { icon: "qr-code", title: "Ingressos Autênticos", text: "QR codes únicos para validação instantânea na entrada" },
  { icon: "headset", title: "Suporte 24h", text: "Nossa equipe está sempre disponível para ajudar você" },
];

export function TrustSection() {
  return (
    <section className={styles.section}>
      <div className="container" style={{ maxWidth: 1200 }}>
        <div className={styles.header}>
          <h2>Por que comprar na Tixio?</h2>
          <p>Garantimos a melhor experiência na compra e uso dos seus ingressos</p>
        </div>
        <ul className={styles.grid}>
          {ITEMS.map((item) => (
            <li key={item.title} className={styles.item}>
              <span className={styles.icon}><Icon name={item.icon} size={32} /></span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
