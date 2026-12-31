import { Icon } from "@/components/Icon";

export const metadata = { title: "Meia-entrada" };

export default function MeiaEntradaPage() {
  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px", paddingBottom: "3rem" }}>
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="card border-0 shadow-sm">
          <div className="card-body p-4 p-md-5">
            <h1 className="mb-4" style={{ color: "var(--primary-orange)", fontWeight: 700 }}>
              Meia-Entrada
            </h1>
            
            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>O Que é Meia-Entrada?</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                A meia-entrada é um direito garantido por lei que permite que estudantes, idosos e pessoas com 
                deficiência paguem 50% do valor do ingresso em eventos culturais, esportivos e de entretenimento.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Quem Tem Direito?</h2>
              <ul className="text-muted" style={{ lineHeight: 1.8 }}>
                <li><strong>Estudantes:</strong> Portadores da Carteira de Identificação Estudantil (CIE) ou documento equivalente</li>
                <li><strong>Idosos:</strong> Pessoas com 60 anos ou mais (com documento de identidade)</li>
                <li><strong>Pessoas com Deficiência:</strong> Com comprovação médica ou documento oficial</li>
                <li><strong>Jovens de Baixa Renda:</strong> Conforme legislação específica</li>
              </ul>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Como Solicitar Meia-Entrada</h2>
              <ol className="text-muted" style={{ lineHeight: 1.8 }}>
                <li>Selecione o evento desejado</li>
                <li>Escolha a opção &quot;Meia-Entrada&quot; durante a compra</li>
                <li>Faça upload dos documentos comprobatórios</li>
                <li>Complete a compra normalmente</li>
                <li>Apresente os documentos no dia do evento</li>
              </ol>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Documentos Necessários</h2>
              <div className="row g-3">
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <h3 className="h6 fw-bold mb-2">Estudantes</h3>
                      <p className="mb-0 small text-muted">CIE, carteira estudantil válida ou comprovante de matrícula</p>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <h3 className="h6 fw-bold mb-2">Idosos</h3>
                      <p className="mb-0 small text-muted">Documento de identidade com data de nascimento</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Importante</h2>
              <div className="alert alert-warning border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 10%, var(--white))" }}>
                <ul className="mb-0" style={{ lineHeight: 1.8 }}>
                  <li>A quantidade de ingressos com meia-entrada pode ser limitada por evento</li>
                  <li>É obrigatória a apresentação dos documentos no dia do evento</li>
                  <li>Documentos falsos resultarão na perda do direito ao ingresso sem reembolso</li>
                  <li>Alguns eventos podem ter políticas específicas sobre meia-entrada</li>
                </ul>
              </div>
            </div>

            <div className="alert alert-info border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 10%, var(--white))" }}>
              <Icon name="info" className="me-2" />
              <strong>Dúvidas?</strong>
              <p className="mb-0 mt-2">Entre em contato com nosso atendimento para esclarecer questões sobre meia-entrada.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

