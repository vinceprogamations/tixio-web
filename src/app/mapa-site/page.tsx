import { Icon } from "@/components/Icon";
import Link from "next/link";


export const metadata = { title: "Mapa do site" };

export default function MapaSitePage() {
  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px", paddingBottom: "3rem" }}>
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="card border-0 shadow-sm">
          <div className="card-body p-4 p-md-5">
            <h1 className="mb-4" style={{ color: "var(--primary-orange)", fontWeight: 700 }}>
              Mapa do Site
            </h1>
            
            <div className="row g-4">
              <div className="col-md-6">
                <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Navegação Principal</h2>
                <ul className="list-unstyled">
                  <li className="mb-2">
                    <Link href="/" className="text-decoration-none text-muted">
                      <Icon name="house" className="me-2" />Início
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/evento" className="text-decoration-none text-muted">
                      <Icon name="calendar-days" className="me-2" />Eventos
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/login" className="text-decoration-none text-muted">
                      <Icon name="log-in" className="me-2" />Entrar
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/dashboard" className="text-decoration-none text-muted">
                      <Icon name="trending-up" className="me-2" />Dashboard
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="col-md-6">
                <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Sobre a Tixio</h2>
                <ul className="list-unstyled">
                  <li className="mb-2">
                    <Link href="/sobre" className="text-decoration-none text-muted">
                      <Icon name="info" className="me-2" />Quem Somos
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/termos" className="text-decoration-none text-muted">
                      <Icon name="file-text" className="me-2" />Termos e Condições
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/privacidade" className="text-decoration-none text-muted">
                      <Icon name="shield-check" className="me-2" />Política de Privacidade
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="col-md-6">
                <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Serviço ao Cliente</h2>
                <ul className="list-unstyled">
                  <li className="mb-2">
                    <Link href="/atendimento" className="text-decoration-none text-muted">
                      <Icon name="headset" className="me-2" />Atendimento ao Cliente
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/pontos-venda" className="text-decoration-none text-muted">
                      <Icon name="map-pin" className="me-2" />Pontos de Venda
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/formas-pagamento" className="text-decoration-none text-muted">
                      <Icon name="credit-card" className="me-2" />Formas de Pagamento
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/retirada-terceiros" className="text-decoration-none text-muted">
                      <Icon name="users" className="me-2" />Retirada por Terceiros
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="col-md-6">
                <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Mais Informações</h2>
                <ul className="list-unstyled">
                  <li className="mb-2">
                    <Link href="/meia-entrada" className="text-decoration-none text-muted">
                      <Icon name="ticket" className="me-2" />Meia-Entrada
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/definicao-privacidade" className="text-decoration-none text-muted">
                      <Icon name="lock" className="me-2" />Definição de Privacidade
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

