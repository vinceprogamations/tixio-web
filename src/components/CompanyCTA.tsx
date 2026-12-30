"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { Icon } from "@/components/Icon";
import { auth } from "@/lib/firebase";
import styles from "./CompanyCTA.module.css";

const BARS = [38, 56, 44, 72, 62, 88, 100];

/** Convite para organizadores, só para quem não está logado. */
export function CompanyCTA() {
  const [visitor, setVisitor] = useState(false);

  useEffect(() => onAuthStateChanged(auth, (user) => setVisitor(!user)), []);

  if (!visitor) return null;

  return (
    <section className={styles.section}>
      <div className={`container ${styles.inner}`}>
        <div>
          <h2>Organize seus eventos com a <span>Tixio</span></h2>
          <p>
            Crie, gerencie e venda ingressos para seus eventos de forma simples e profissional.
            Tenha controle total sobre suas vendas e seus participantes.
          </p>
          <ul>
            <li><Icon name="trending-up" size={20} />Relatórios detalhados</li>
            <li><Icon name="users" size={20} />Gestão de participantes</li>
            <li><Icon name="credit-card" size={20} />Pagamentos seguros</li>
          </ul>
          <div className={styles.actions}>
            <Link href="/dashboard/novo-evento" className="btn btn-brand btn-lg gap-2"><Icon name="plus" size={20} />Criar meu primeiro evento</Link>
            <Link href="/login" className={`btn btn-lg gap-2 ${styles.secondary}`}><Icon name="log-in" size={20} />Já tenho conta</Link>
          </div>
        </div>

        <div className={styles.scene} aria-hidden="true">
          <div className={styles.window}>
            <div className={styles.dots}><i /><i /><i /></div>
            <div className={styles.screen}>
              <div className={styles.line} style={{ width: "62%" }} />
              <div className={styles.line} style={{ width: "38%" }} />
              <div className={styles.chart}>
                {BARS.map((height, i) => <i key={i} style={{ height: `${height}%`, animationDelay: `${i * 70}ms` }} />)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
