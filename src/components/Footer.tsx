"use client";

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
            <h5 className={styles.sectionTitle}>Sobre a Tixio</h5>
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
            <h5 className={styles.sectionTitle}>Serviço ao Cliente</h5>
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
            <h5 className={styles.sectionTitle}>Mais Tixio</h5>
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
            <h5 className={styles.sectionTitle}>Contato</h5>
            <div className={styles.socialLinks}>
              <a 
                href="https://facebook.com" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="Facebook"
                className={styles.socialLink}
              >
                <i className="fab fa-facebook"></i>
              </a>
              <a 
                href="https://instagram.com" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="Instagram"
                className={styles.socialLink}
              >
                <i className="fab fa-instagram"></i>
              </a>
              <a 
                href="https://twitter.com" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="Twitter"
                className={styles.socialLink}
              >
                <i className="fab fa-twitter"></i>
              </a>
              <a 
                href="https://linkedin.com" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className={styles.socialLink}
              >
                <i className="fab fa-linkedin"></i>
              </a>
            </div>
            <p className={styles.contactInfo}>
              <i className="fas fa-envelope me-2"></i>
              contato@tixio.com.br
            </p>
            <p className={styles.contactInfo}>
              <i className="fas fa-phone me-2"></i>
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
              <i className="fas fa-shield-alt me-1"></i>
              Site Seguro
            </span>
            <span className={styles.badge}>
              <i className="fas fa-lock me-1"></i>
              SSL
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

