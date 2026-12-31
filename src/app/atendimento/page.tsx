import { Icon } from "@/components/Icon";

export const metadata = { title: "Atendimento" };

export default function AtendimentoPage() {
  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px", paddingBottom: "3rem" }}>
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="card border-0 shadow-sm">
          <div className="card-body p-4 p-md-5">
            <h1 className="mb-4" style={{ color: "var(--primary-orange)", fontWeight: 700 }}>
              Atendimento ao Cliente
            </h1>
            
            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Canais de Atendimento</h2>
              <div className="row g-3">
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <Icon name="phone" size={28} className="mb-2" />
                      <h3 className="h5">Telefone</h3>
                      <p className="mb-0 text-muted">(11) 3000-0000</p>
                      <small className="text-muted">Segunda a Sexta, 9h às 18h</small>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <Icon name="mail" size={28} className="mb-2" />
                      <h3 className="h5">E-mail</h3>
                      <p className="mb-0 text-muted">contato@tixio.com.br</p>
                      <small className="text-muted">Resposta em até 24h</small>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <Icon name="messages-square" size={28} className="mb-2" />
                      <h3 className="h5">Chat Online</h3>
                      <p className="mb-0 text-muted">Disponível no site</p>
                      <small className="text-muted">Segunda a Sexta, 9h às 18h</small>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <Icon name="whatsapp" size={28} className="mb-2" />
                      <h3 className="h5">WhatsApp</h3>
                      <p className="mb-0 text-muted">(11) 99999-9999</p>
                      <small className="text-muted">Segunda a Sexta, 9h às 18h</small>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Perguntas Frequentes</h2>
              <div className="accordion" id="faqAccordion">
                <div className="accordion-item">
                  <h2 className="accordion-header">
                    <button className="accordion-button" type="button" data-bs-toggle="collapse" data-bs-target="#faq1">
                      Como compro ingressos?
                    </button>
                  </h2>
                  <div id="faq1" className="accordion-collapse collapse show" data-bs-parent="#faqAccordion">
                    <div className="accordion-body">
                      Navegue pelos eventos disponíveis, selecione o evento desejado, escolha a quantidade de ingressos 
                      e finalize a compra com seus dados e forma de pagamento preferida.
                    </div>
                  </div>
                </div>
                <div className="accordion-item">
                  <h2 className="accordion-header">
                    <button className="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#faq2">
                      Como recebo meus ingressos?
                    </button>
                  </h2>
                  <div id="faq2" className="accordion-collapse collapse" data-bs-parent="#faqAccordion">
                    <div className="accordion-body">
                      Após a confirmação do pagamento, você receberá os ingressos por e-mail. Também é possível acessá-los 
                      na área do usuário em nosso site.
                    </div>
                  </div>
                </div>
                <div className="accordion-item">
                  <h2 className="accordion-header">
                    <button className="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#faq3">
                      Posso cancelar ou trocar meu ingresso?
                    </button>
                  </h2>
                  <div id="faq3" className="accordion-collapse collapse" data-bs-parent="#faqAccordion">
                    <div className="accordion-body">
                      A política de cancelamento e troca varia conforme o organizador do evento. Consulte as condições 
                      específicas na página do evento ou entre em contato conosco.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="alert alert-success border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 10%, var(--white))" }}>
              <Icon name="headset" className="me-2" />
              <strong>Estamos aqui para ajudar!</strong>
              <p className="mb-0 mt-2">Nossa equipe está pronta para esclarecer suas dúvidas e resolver qualquer problema.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

