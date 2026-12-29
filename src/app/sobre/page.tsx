export default function SobrePage() {
  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px", paddingBottom: "3rem" }}>
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="card border-0 shadow-sm">
          <div className="card-body p-4 p-md-5">
            <h1 className="mb-4" style={{ color: "var(--primary-orange)", fontWeight: 700 }}>
              Quem Somos
            </h1>
            
            <div className="mb-4">
              <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>Nossa História</h3>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                A Tixio é uma plataforma inovadora de venda e gerenciamento de ingressos para eventos de todos os tipos. 
                Fundada com a missão de democratizar o acesso à cultura e entretenimento, oferecemos uma solução completa 
                e intuitiva para organizadores de eventos e público em geral.
              </p>
            </div>

            <div className="mb-4">
              <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>Nossa Missão</h3>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Facilitar a conexão entre organizadores de eventos e o público, proporcionando uma experiência 
                segura, prática e acessível na compra e gestão de ingressos. Acreditamos que todos devem ter 
                acesso fácil a eventos culturais, esportivos e de entretenimento.
              </p>
            </div>

            <div className="mb-4">
              <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>Nossos Valores</h3>
              <ul className="text-muted" style={{ lineHeight: 1.8 }}>
                <li><strong>Transparência:</strong> Preços claros e sem surpresas</li>
                <li><strong>Segurança:</strong> Proteção de dados e transações seguras</li>
                <li><strong>Inovação:</strong> Tecnologia de ponta para melhor experiência</li>
                <li><strong>Acessibilidade:</strong> Plataforma inclusiva e fácil de usar</li>
                <li><strong>Compromisso:</strong> Suporte dedicado ao cliente</li>
              </ul>
            </div>

            <div className="mb-4">
              <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>O Que Oferecemos</h3>
              <div className="row g-3">
                <div className="col-md-6">
                  <div className="d-flex align-items-start gap-2">
                    <i className="fas fa-check-circle mt-1" style={{ color: "var(--primary-orange)" }}></i>
                    <div>
                      <strong>Venda de Ingressos Online</strong>
                      <p className="text-muted small mb-0">Sistema completo de vendas com múltiplas formas de pagamento</p>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="d-flex align-items-start gap-2">
                    <i className="fas fa-check-circle mt-1" style={{ color: "var(--primary-orange)" }}></i>
                    <div>
                      <strong>Gestão de Eventos</strong>
                      <p className="text-muted small mb-0">Dashboard completo para organizadores</p>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="d-flex align-items-start gap-2">
                    <i className="fas fa-check-circle mt-1" style={{ color: "var(--primary-orange)" }}></i>
                    <div>
                      <strong>Check-in Digital</strong>
                      <p className="text-muted small mb-0">Sistema de validação com QR Code</p>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="d-flex align-items-start gap-2">
                    <i className="fas fa-check-circle mt-1" style={{ color: "var(--primary-orange)" }}></i>
                    <div>
                      <strong>Relatórios e Analytics</strong>
                      <p className="text-muted small mb-0">Dados detalhados sobre seus eventos</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="alert alert-info border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 10%, var(--white))" }}>
              <i className="fas fa-info-circle me-2"></i>
              <strong>Entre em Contato</strong>
              <p className="mb-0 mt-2">Tem dúvidas ou sugestões? Entre em contato conosco através do nosso atendimento ao cliente.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

