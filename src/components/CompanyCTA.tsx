"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import styles from "./CompanyCTA.module.css";

interface CompanyCTAProps {
  className?: string;
}

export function CompanyCTA({ className = "" }: CompanyCTAProps) {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleCreateEvent = () => {
    router.push("/dashboard/novo-evento");
  };

  const handleLogin = () => {
    router.push("/login");
  };

  // Não renderizar se o usuário estiver logado
  if (loading) {
    return null; // Ou um loading spinner se preferir
  }

  if (user) {
    return null; // Usuário logado, não mostrar o CTA
  }

  return (
    <section className={`${styles.companyCTA} ${className}`}>
      <div className={styles.container}>
        <div className={styles.content}>
          <div className={styles.textContent}>
            <h2 className={styles.title}>
              Organize seus eventos com a <span className={styles.highlight}>Tixio</span>
            </h2>
            <p className={styles.description}>
              Crie, gerencie e venda ingressos para seus eventos de forma simples e profissional. 
              Tenha controle total sobre suas vendas e seus participantes.
            </p>
            <div className={styles.benefits}>
              <div className={styles.benefit}>
                <i className="fas fa-chart-line"></i>
                <span>Relatórios detalhados</span>
              </div>
              <div className={styles.benefit}>
                <i className="fas fa-users"></i>
                <span>Gestão de participantes</span>
              </div>
              <div className={styles.benefit}>
                <i className="fas fa-credit-card"></i>
                <span>Pagamentos seguros</span>
              </div>
            </div>
          </div>
          
          <div className={styles.actions}>
            <button 
              className={styles.primaryButton}
              onClick={handleCreateEvent}
            >
              <i className="fas fa-plus"></i>
              Criar meu primeiro evento
            </button>
            <button 
              className={styles.secondaryButton}
              onClick={handleLogin}
            >
              <i className="fas fa-sign-in-alt"></i>
              Já tenho conta
            </button>
          </div>
        </div>
        
        <div className={styles.visual}>
          <div className={styles.dashboardMockup}>
            <div className={styles.mockupHeader}>
              <div className={styles.mockupDots}>
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
            <div className={styles.mockupContent}>
              <div className={styles.mockupCard}>
                <div className={styles.mockupCardHeader}></div>
                <div className={styles.mockupCardBody}>
                  <div className={styles.mockupBar}></div>
                  <div className={styles.mockupBar}></div>
                  <div className={styles.mockupBar}></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
