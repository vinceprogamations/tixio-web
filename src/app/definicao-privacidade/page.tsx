export default function DefinicaoPrivacidadePage() {
  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px", paddingBottom: "3rem" }}>
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="card border-0 shadow-sm">
          <div className="card-body p-4 p-md-5">
            <h1 className="mb-4" style={{ color: "var(--primary-orange)", fontWeight: 700 }}>
              Definição de Privacidade
            </h1>
            
            <div className="mb-4">
              <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>O Que é Privacidade?</h3>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Privacidade é o direito fundamental de todo indivíduo de controlar suas informações pessoais e 
                decidir como, quando e com quem compartilhá-las. Na Tixio, levamos a privacidade muito a sério.
              </p>
            </div>

            <div className="mb-4">
              <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>Nossa Definição de Privacidade</h3>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                Para nós, privacidade significa:
              </p>
              <ul className="text-muted" style={{ lineHeight: 1.8 }}>
                <li><strong>Transparência:</strong> Você sabe quais dados coletamos e como os usamos</li>
                <li><strong>Controle:</strong> Você tem controle sobre suas informações pessoais</li>
                <li><strong>Segurança:</strong> Protegemos seus dados com tecnologia de ponta</li>
                <li><strong>Minimização:</strong> Coletamos apenas os dados necessários para nossos serviços</li>
                <li><strong>Respeito:</strong> Respeitamos suas escolhas e preferências</li>
              </ul>
            </div>

            <div className="mb-4">
              <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>Como Protegemos sua Privacidade</h3>
              <div className="row g-3">
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <i className="fas fa-lock fa-2x mb-2" style={{ color: "var(--primary-orange)" }}></i>
                      <h6 className="fw-bold mb-2">Criptografia</h6>
                      <p className="mb-0 small text-muted">Todos os dados são transmitidos e armazenados com criptografia SSL</p>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <i className="fas fa-shield-alt fa-2x mb-2" style={{ color: "var(--primary-orange)" }}></i>
                      <h6 className="fw-bold mb-2">Segurança</h6>
                      <p className="mb-0 small text-muted">Sistemas protegidos contra acessos não autorizados</p>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <i className="fas fa-user-shield fa-2x mb-2" style={{ color: "var(--primary-orange)" }}></i>
                      <h6 className="fw-bold mb-2">Controle</h6>
                      <p className="mb-0 small text-muted">Você pode acessar, editar ou excluir seus dados a qualquer momento</p>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="card border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 5%, var(--white))" }}>
                    <div className="card-body p-3">
                      <i className="fas fa-eye-slash fa-2x mb-2" style={{ color: "var(--primary-orange)" }}></i>
                      <h6 className="fw-bold mb-2">Não Vendemos Dados</h6>
                      <p className="mb-0 small text-muted">Nunca vendemos suas informações pessoais a terceiros</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-4">
              <h3 className="h5 mb-3" style={{ color: "var(--text-primary)" }}>Seus Direitos</h3>
              <p className="text-muted" style={{ lineHeight: 1.8 }}>
                De acordo com a LGPD (Lei Geral de Proteção de Dados), você tem direito a:
              </p>
              <ul className="text-muted" style={{ lineHeight: 1.8 }}>
                <li>Saber quais dados temos sobre você</li>
                <li>Acessar seus dados pessoais</li>
                <li>Corrigir dados incompletos ou desatualizados</li>
                <li>Solicitar a exclusão de seus dados</li>
                <li>Revogar seu consentimento a qualquer momento</li>
                <li>Solicitar a portabilidade de seus dados</li>
              </ul>
            </div>

            <div className="alert alert-success border-0" style={{ background: "color-mix(in srgb, var(--primary-orange) 10%, var(--white))" }}>
              <i className="fas fa-check-circle me-2"></i>
              <strong>Compromisso com sua Privacidade</strong>
              <p className="mb-0 mt-2">Estamos comprometidos em proteger sua privacidade e garantir que você tenha controle total sobre suas informações pessoais.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

