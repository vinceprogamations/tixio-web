import { Icon } from "@/components/Icon";

export const metadata = { title: "Retirada por terceiros" };

export default function RetiradaTerceirosPage() {
  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px", paddingBottom: "3rem" }}>
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="card border-0 shadow-sm">
          <div className="card-body p-4 p-md-5">
            <h1 className="mb-4" style={{ color: "var(--primary-orange)", fontWeight: 700 }}>
              Retirada de Ingressos por Terceiros
            </h1>
            
            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Autorização para Retirada</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                É possível autorizar uma terceira pessoa para retirar seus ingressos, seja em pontos físicos ou no 
                local do evento. Para isso, é necessário seguir alguns procedimentos de segurança.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Como Autorizar</h2>
              <ol className="text-muted" style={{ lineHeight: 1.8 }}>
                <li>Acesse sua conta na Tixio</li>
                <li>Vá até a seção &quot;Meus Ingressos&quot;</li>
                <li>Selecione o evento desejado</li>
                <li>Clique em &quot;Autorizar Retirada por Terceiro&quot;</li>
                <li>Preencha os dados da pessoa autorizada</li>
                <li>Envie a autorização por e-mail</li>
              </ol>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Documentos Necessários</h2>
              <p className="text-muted mb-3" style={{ lineHeight: 1.8 }}>
                A pessoa autorizada deve apresentar no momento da retirada:
              </p>
              <ul className="text-muted" style={{ lineHeight: 1.8 }}>
                <li>Documento de identidade com foto (RG, CNH ou Passaporte) da pessoa autorizada</li>
                <li>Cópia do documento de identidade do comprador</li>
                <li>Autorização impressa ou digital (e-mail de confirmação)</li>
                <li>Comprovante de compra (quando solicitado)</li>
              </ul>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Regras Importantes</h2>
              <div className="alert alert-warning border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 10%, var(--white))" }}>
                <ul className="mb-0" style={{ lineHeight: 1.8 }}>
                  <li>A autorização deve ser feita com pelo menos 24 horas de antecedência</li>
                  <li>Apenas uma pessoa pode ser autorizada por compra</li>
                  <li>A autorização é válida apenas para o evento específico</li>
                  <li>Em caso de dúvida, a retirada pode ser negada por segurança</li>
                  <li>O comprador é responsável por todas as ações do autorizado</li>
                </ul>
              </div>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>Cancelar Autorização</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Você pode cancelar uma autorização a qualquer momento através da sua conta. Após o cancelamento, 
                apenas você poderá retirar os ingressos.
              </p>
            </div>

            <div className="alert alert-info border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 10%, var(--white))" }}>
              <Icon name="shield-check" className="me-2" />
              <strong>Segurança em Primeiro Lugar</strong>
              <p className="mb-0 mt-2">Todas as medidas de segurança são tomadas para proteger seus ingressos. Em caso de dúvidas, entre em contato conosco.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

