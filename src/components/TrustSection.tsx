"use client";

import styles from "./TrustSection.module.css";

interface TrustItem {
  icon: string;
  title: string;
  description: string;
}

interface TrustSectionProps {
  className?: string;
}

export function TrustSection({ className = "" }: TrustSectionProps) {
  const trustItems: TrustItem[] = [
    {
      icon: "fas fa-lock",
      title: "Compra Segura",
      description: "Seus dados e pagamentos protegidos com criptografia SSL"
    },
    {
      icon: "fas fa-qrcode",
      title: "Ingressos Autênticos",
      description: "QR codes únicos para validação instantânea na entrada"
    },
    {
      icon: "fas fa-headset",
      title: "Suporte 24h",
      description: "Nossa equipe está sempre disponível para ajudar você"
    }
  ];

  return (
    <section className={`${styles.trustSection} ${className}`}>
      <div className={styles.container}>
        <div className={styles.header}>
          <h2 className={styles.title}>Por que comprar na Tixio?</h2>
          <p className={styles.subtitle}>
            Garantimos a melhor experiência na compra e uso dos seus ingressos
          </p>
        </div>
        
        <div className={styles.trustGrid}>
          {trustItems.map((item, index) => (
            <div key={index} className={styles.trustItem}>
              <div className={styles.iconContainer}>
                <i className={`${item.icon} ${styles.icon}`}></i>
              </div>
              <h3 className={styles.itemTitle}>{item.title}</h3>
              <p className={styles.itemDescription}>{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
