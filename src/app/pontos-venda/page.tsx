import { Icon } from "@/components/Icon";

export const metadata = { title: "Pontos de venda" };

export default function PontosVendaPage() {
  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px", paddingBottom: "3rem" }}>
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="card border-0 shadow-sm">
          <div className="card-body p-4 p-md-5">
            <h1 className="mb-4" style={{ color: "var(--primary-orange)", fontWeight: 700 }}>
              Pontos de Venda e Retirada
            </h1>
            
            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Venda Online</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                A forma mais conveniente de comprar seus ingressos é através do nosso site. Você pode comprar a qualquer 
                momento, de qualquer lugar, e receber seus ingressos instantaneamente por e-mail.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Pontos de Retirada Física</h2>
              <p className="text-muted mb-3" style={{ lineHeight: 1.8 }}>
                Para eventos que oferecem retirada física, você pode retirar seus ingressos nos seguintes pontos:
              </p>
              
              <div className="row g-3">
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <h3 className="h6 fw-bold mb-2">São Paulo - Centro</h3>
                      <p className="mb-1 small text-muted">Rua Exemplo, 123 - Centro</p>
                      <p className="mb-0 small text-muted">Segunda a Sexta: 9h às 18h</p>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <h3 className="h6 fw-bold mb-2">São Paulo - Zona Sul</h3>
                      <p className="mb-1 small text-muted">Av. Exemplo, 456 - Zona Sul</p>
                      <p className="mb-0 small text-muted">Segunda a Sexta: 9h às 18h</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Retirada no Local do Evento</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Alguns eventos permitem retirada de ingressos diretamente no local, no dia do evento. Consulte as 
                informações específicas na página do evento ou entre em contato com o organizador.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Documentos Necessários</h2>
              <ul className="text-muted" style={{ lineHeight: 1.8 }}>
                <li>Documento de identidade com foto (RG, CNH ou Passaporte)</li>
                <li>Comprovante de compra (e-mail ou código de confirmação)</li>
                <li>Cartão utilizado na compra (quando aplicável)</li>
              </ul>
            </div>

            <div className="alert alert-info border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 10%, var(--white))" }}>
              <Icon name="info" className="me-2" />
              <strong>Importante</strong>
              <p className="mb-0 mt-2">A disponibilidade de pontos físicos pode variar conforme o evento. Sempre consulte as informações específicas na página do evento.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

