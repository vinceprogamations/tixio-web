import { Icon } from "@/components/Icon";

export const metadata = { title: "Termos de uso" };

export default function TermosPage() {
  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px", paddingBottom: "3rem" }}>
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="card border-0 shadow-sm">
          <div className="card-body p-4 p-md-5">
            <h1 className="mb-4" style={{ color: "var(--primary-orange)", fontWeight: 700 }}>
              Termos e Condições Gerais
            </h1>
            
            <p className="text-muted mb-4">
              <small>Última atualização: {new Date().toLocaleDateString('pt-BR')}</small>
            </p>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>1. Aceitação dos Termos</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Ao acessar e utilizar a plataforma Tixio, você concorda em cumprir e estar vinculado a estes 
                Termos e Condições Gerais. Se você não concorda com qualquer parte destes termos, não deve utilizar 
                nossos serviços.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>2. Uso da Plataforma</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                A Tixio é uma plataforma que conecta organizadores de eventos e compradores de ingressos. 
                Você concorda em usar a plataforma apenas para fins legais e de acordo com estes termos.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>3. Compra de Ingressos</h2>
              <ul className="text-muted" style={{ lineHeight: 1.8 }}>
                <li>Os preços dos ingressos são definidos pelos organizadores dos eventos</li>
                <li>Taxas de serviço podem ser aplicadas e serão informadas antes da confirmação da compra</li>
                <li>Após a compra, os ingressos são de responsabilidade do comprador</li>
                <li>Política de reembolso segue as regras estabelecidas pelo organizador do evento</li>
              </ul>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>4. Responsabilidades</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                A Tixio atua como intermediária na venda de ingressos. Não somos responsáveis pela qualidade, 
                cancelamento ou alterações nos eventos. Qualquer questão relacionada ao evento deve ser direcionada 
                ao organizador.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>5. Propriedade Intelectual</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Todo o conteúdo da plataforma, incluindo textos, gráficos, logos e software, é propriedade da 
                Tixio ou de seus licenciadores e está protegido por leis de direitos autorais.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>6. Modificações</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Reservamo-nos o direito de modificar estes termos a qualquer momento. As alterações entrarão 
                em vigor imediatamente após a publicação. É sua responsabilidade revisar periodicamente estes termos.
              </p>
            </div>

            <div className="alert alert-warning border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 10%, var(--white))" }}>
              <Icon name="triangle-alert" className="me-2" />
              <strong>Dúvidas?</strong>
              <p className="mb-0 mt-2">Para questões sobre estes termos, entre em contato através do nosso atendimento ao cliente.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

