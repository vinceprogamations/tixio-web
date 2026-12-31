import { Icon } from "@/components/Icon";

export const metadata = { title: "Formas de pagamento" };

export default function FormasPagamentoPage() {
  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px", paddingBottom: "3rem" }}>
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="card border-0 shadow-sm">
          <div className="card-body p-4 p-md-5">
            <h1 className="mb-4" style={{ color: "var(--primary-orange)", fontWeight: 700 }}>
              Formas de Pagamento
            </h1>
            
            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Cartões de Crédito</h2>
              <div className="d-flex flex-wrap gap-3 mb-3">
                <span className="badge bg-light text-dark p-2">
                  <Icon name="cc-visa" size={28} className="me-1" /> Visa
                </span>
                <span className="badge bg-light text-dark p-2">
                  <Icon name="cc-mastercard" size={28} className="me-1" /> Mastercard
                </span>
                <span className="badge bg-light text-dark p-2">
                  <Icon name="cc-amex" size={28} className="me-1" /> American Express
                </span>
                <span className="badge bg-light text-dark p-2">
                  <Icon name="cc-discover" size={28} className="me-1" /> Elo
                </span>
              </div>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Aceitamos todos os cartões de crédito das bandeiras acima. O pagamento pode ser parcelado em até 12x 
                sem juros (conforme disponibilidade do estabelecimento).
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Cartões de Débito</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Aceitamos cartões de débito das principais bandeiras. O valor é debitado imediatamente da sua conta.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>PIX</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Pagamento instantâneo via PIX. A confirmação é imediata e você recebe seus ingressos na hora. 
                Disponível 24 horas por dia, 7 dias por semana.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Boleto Bancário</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Disponível para compras com até 3 dias de antecedência do evento. O boleto pode ser pago em qualquer 
                banco, lotérica ou pela internet banking. Os ingressos são liberados após a confirmação do pagamento, 
                que pode levar até 2 dias úteis.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Segurança</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Todas as transações são processadas de forma segura através de criptografia SSL. Não armazenamos 
                dados completos de cartão de crédito. Utilizamos processadores de pagamento certificados e seguros.
              </p>
            </div>

            <div className="alert alert-success border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 10%, var(--white))" }}>
              <Icon name="shield-check" className="me-2" />
              <strong>Transações Seguras</strong>
              <p className="mb-0 mt-2">Todas as formas de pagamento são processadas com segurança máxima para proteger seus dados.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

