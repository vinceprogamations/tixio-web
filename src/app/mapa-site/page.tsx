import Link from "next/link";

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
                <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>Navegação Principal</h3>
                <ul className="list-unstyled">
                  <li className="mb-2">
                    <Link href="/" className="text-decoration-none text-muted">
                      <i className="fas fa-home me-2" style={{ color: "var(--primary-orange)" }}></i>Início
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/evento" className="text-decoration-none text-muted">
                      <i className="fas fa-calendar me-2" style={{ color: "var(--primary-orange)" }}></i>Eventos
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/login" className="text-decoration-none text-muted">
                      <i className="fas fa-sign-in-alt me-2" style={{ color: "var(--primary-orange)" }}></i>Entrar
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/dashboard" className="text-decoration-none text-muted">
                      <i className="fas fa-chart-line me-2" style={{ color: "var(--primary-orange)" }}></i>Dashboard
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="col-md-6">
                <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>Sobre a Tixio</h3>
                <ul className="list-unstyled">
                  <li className="mb-2">
                    <Link href="/sobre" className="text-decoration-none text-muted">
                      <i className="fas fa-info-circle me-2" style={{ color: "var(--primary-orange)" }}></i>Quem Somos
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/termos" className="text-decoration-none text-muted">
                      <i className="fas fa-file-contract me-2" style={{ color: "var(--primary-orange)" }}></i>Termos e Condições
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/privacidade" className="text-decoration-none text-muted">
                      <i className="fas fa-shield-alt me-2" style={{ color: "var(--primary-orange)" }}></i>Política de Privacidade
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="col-md-6">
                <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>Serviço ao Cliente</h3>
                <ul className="list-unstyled">
                  <li className="mb-2">
                    <Link href="/atendimento" className="text-decoration-none text-muted">
                      <i className="fas fa-headset me-2" style={{ color: "var(--primary-orange)" }}></i>Atendimento ao Cliente
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/pontos-venda" className="text-decoration-none text-muted">
                      <i className="fas fa-map-marker-alt me-2" style={{ color: "var(--primary-orange)" }}></i>Pontos de Venda
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/formas-pagamento" className="text-decoration-none text-muted">
                      <i className="fas fa-credit-card me-2" style={{ color: "var(--primary-orange)" }}></i>Formas de Pagamento
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/retirada-terceiros" className="text-decoration-none text-muted">
                      <i className="fas fa-user-friends me-2" style={{ color: "var(--primary-orange)" }}></i>Retirada por Terceiros
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="col-md-6">
                <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>Mais Informações</h3>
                <ul className="list-unstyled">
                  <li className="mb-2">
                    <Link href="/meia-entrada" className="text-decoration-none text-muted">
                      <i className="fas fa-ticket-alt me-2" style={{ color: "var(--primary-orange)" }}></i>Meia-Entrada
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link href="/definicao-privacidade" className="text-decoration-none text-muted">
                      <i className="fas fa-lock me-2" style={{ color: "var(--primary-orange)" }}></i>Definição de Privacidade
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

