"use client";

import { Icon } from "@/components/Icon";
import Link from "next/link";
import styles from "./Footer.module.css";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.footerContent}>
          {/* Sobre a Tixio */}
          <div className={styles.footerSection}>
            <h2 className={styles.sectionTitle}>Sobre a Tixio</h2>
            <ul className={styles.footerLinks}>
              <li>
                <Link href="/sobre">Quem Somos</Link>
              </li>
              <li>
                <Link href="/termos">Termos e Condições Gerais</Link>
              </li>
              <li>
                <Link href="/privacidade">Política de Privacidade</Link>
              </li>
              <li>
                <Link href="/mapa-site">Mapa do Site</Link>
              </li>
            </ul>
          </div>

          {/* Serviço ao Cliente */}
          <div className={styles.footerSection}>
            <h2 className={styles.sectionTitle}>Serviço ao Cliente</h2>
            <ul className={styles.footerLinks}>
              <li>
                <Link href="/atendimento">Atendimento ao Cliente</Link>
              </li>
              <li>
                <Link href="/pontos-venda">Pontos de Venda e Retirada</Link>
              </li>
              <li>
                <Link href="/formas-pagamento">Formas de Pagamento</Link>
              </li>
              <li>
                <Link href="/retirada-terceiros">Retirada de Ingressos por Terceiros</Link>
              </li>
            </ul>
          </div>

          {/* Mais Tixio */}
          <div className={styles.footerSection}>
            <h2 className={styles.sectionTitle}>Mais Tixio</h2>
            <ul className={styles.footerLinks}>
              <li>
                <Link href="/meia-entrada">Meia-Entrada</Link>
              </li>
              <li>
                <Link href="/definicao-privacidade">Definição de Privacidade</Link>
              </li>
            </ul>
          </div>

          {/* Redes Sociais e Contato */}
          <div className={styles.footerSection}>
            <h2 className={styles.sectionTitle}>Contato</h2>
            <div className={styles.socialLinks}>
              <a 
                href="https://facebook.com" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="Facebook"
                className={styles.socialLink}
              >
                <Icon name="facebook" />
              </a>
              <a 
                href="https://instagram.com" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="Instagram"
                className={styles.socialLink}
              >
                <Icon name="instagram" />
              </a>
              <a 
                href="https://twitter.com" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="Twitter"
                className={styles.socialLink}
              >
                <Icon name="x-twitter" />
              </a>
              <a 
                href="https://linkedin.com" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className={styles.socialLink}
              >
                <Icon name="linkedin" />
              </a>
            </div>
            <p className={styles.contactInfo}>
              <Icon name="mail" className="me-2" />
              contato@tixio.com.br
            </p>
            <p className={styles.contactInfo}>
              <Icon name="phone" className="me-2" />
              (11) 3000-0000
            </p>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <div className={styles.copyright}>
            <p>&copy; {currentYear} Tixio. Todos os direitos reservados.</p>
          </div>
          <div className={styles.footerBadges}>
            <span className={styles.badge}>
              <Icon name="shield-check" className="me-1" />
              Site Seguro
            </span>
            <span className={styles.badge}>
              <Icon name="lock" className="me-1" />
              SSL
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

