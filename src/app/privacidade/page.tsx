import { Icon } from "@/components/Icon";

export const metadata = { title: "Política de privacidade" };

export default function PrivacidadePage() {
  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px", paddingBottom: "3rem" }}>
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="card border-0 shadow-sm">
          <div className="card-body p-4 p-md-5">
            <h1 className="mb-4" style={{ color: "var(--primary-orange)", fontWeight: 700 }}>
              Política de Privacidade
            </h1>
            
            <p className="text-muted mb-4">
              <small>Última atualização: {new Date().toLocaleDateString('pt-BR')}</small>
            </p>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>1. Informações que Coletamos</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Coletamos informações que você nos fornece diretamente, como nome, e-mail, telefone, endereço e 
                informações de pagamento. Também coletamos automaticamente informações sobre seu uso da plataforma, 
                incluindo dados de navegação e preferências.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>2. Como Usamos suas Informações</h2>
              <ul className="text-muted" style={{ lineHeight: 1.8 }}>
                <li>Processar e gerenciar suas compras de ingressos</li>
                <li>Enviar confirmações e atualizações sobre eventos</li>
                <li>Melhorar nossos serviços e experiência do usuário</li>
                <li>Enviar comunicações de marketing (com seu consentimento)</li>
                <li>Cumprir obrigações legais e prevenir fraudes</li>
              </ul>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>3. Compartilhamento de Informações</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Não vendemos suas informações pessoais. Podemos compartilhar informações com organizadores de eventos 
                para fins de gestão do evento, com processadores de pagamento para transações, e quando exigido por lei.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>4. Segurança dos Dados</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Implementamos medidas de segurança técnicas e organizacionais para proteger suas informações pessoais 
                contra acesso não autorizado, alteração, divulgação ou destruição. Utilizamos criptografia SSL para 
                proteger transações.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>5. Seus Direitos</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Você tem o direito de acessar, corrigir, excluir ou limitar o processamento de suas informações 
                pessoais. Também pode se opor ao processamento ou solicitar a portabilidade de seus dados. 
                Para exercer esses direitos, entre em contato conosco.
              </p>
            </div>

            <div className="mb-4">
              <h2 className="h5 mb-3 tx-plain" style={{ color: "var(--text-primary)" }}>6. Cookies</h2>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Utilizamos cookies e tecnologias similares para melhorar sua experiência, analisar o uso da plataforma 
                e personalizar conteúdo. Você pode gerenciar suas preferências de cookies nas configurações do navegador.
              </p>
            </div>

            <div className="alert alert-info border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 10%, var(--white))" }}>
              <Icon name="shield-check" className="me-2" />
              <strong>Proteção de Dados</strong>
              <p className="mb-0 mt-2">Estamos comprometidos em proteger sua privacidade. Para questões sobre esta política, entre em contato conosco.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

