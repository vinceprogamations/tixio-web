'use client';

import { Icon } from "@/components/Icon";
import { TixioLogo } from "@/components/TixioLogo";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useSession } from '@/hooks/useAccount';
import Spinner from './Spinner';
import { LogoutConfirmModal } from './ui/LogoutConfirmModal';

export default function Navbar() {
  const pathname = usePathname();
  const { loading: isLoading, user, type: userType } = useSession();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Fecha o menu do celular ao trocar de página
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const isActive = (path: string) => (pathname.replace(/\/$/, "") || "/") === path;

  if (isLoading) {
    return (
      <nav className="navbar navbar-expand-lg navbar-light tx-navbar fixed-top" style={{ backgroundColor: 'var(--brand)' }}>
        <div className="container">
          <Link className="navbar-brand fw-bold" href="/" style={{ fontSize: '1.5rem' }}>
            <TixioLogo />
          </Link>
          <div className="navbar-nav ms-auto">
            <span className="nav-link d-flex align-items-center gap-2">
              <Spinner size={18} /> Carregando
            </span>
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav className="navbar navbar-expand-lg navbar-light tx-navbar fixed-top" style={{ backgroundColor: 'var(--brand)' }}>
      <div className="container">
        <Link className="navbar-brand fw-bold" href="/" style={{ fontSize: '1.5rem' }}>
          <TixioLogo />
        </Link>

        <button
          type="button"
          className="navbar-toggler border-0"
          onClick={() => setMenuOpen((open) => !open)}
          aria-controls="navbarNav"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
        >
          <Icon name={menuOpen ? "x" : "menu"} size={26} />
        </button>

        <div className={`collapse navbar-collapse ${menuOpen ? 'show' : ''}`} id="navbarNav">
          <ul className="navbar-nav me-auto">
            <li className="nav-item">
              <Link 
                className={`nav-link fw-500 ${isActive('/') ? 'active' : ''}`}
                  aria-current={isActive('/') ? 'page' : undefined}
                href="/"
              >
                Início
              </Link>
            </li>
            <li className="nav-item">
              <Link 
                className={`nav-link fw-500 ${isActive('/evento') ? 'active' : ''}`}
                  aria-current={isActive('/evento') ? 'page' : undefined}
                href="/evento"
              >
                Eventos
              </Link>
            </li>
            {user && userType === 'company' && (
              <li className="nav-item">
                <Link 
                  className={`nav-link fw-500 ${isActive('/dashboard') ? 'active' : ''}`}
                  aria-current={isActive('/dashboard') ? 'page' : undefined}
                  href="/dashboard"
                >
                  Painel
                </Link>
              </li>
            )}
            {user && (
              <li className="nav-item">
                <Link 
                  className={`nav-link fw-500 ${(userType === 'company' ? isActive('/dashboard/perfil') : isActive('/usuario')) ? 'active' : ''}`}
                  aria-current={(userType === 'company' ? isActive('/dashboard/perfil') : isActive('/usuario')) ? 'page' : undefined}
                  href={userType === 'company' ? '/dashboard/perfil' : '/usuario'}
                >
                  Meu perfil
                </Link>
              </li>
            )}
          </ul>

          <ul className="navbar-nav align-items-center gap-2">
            {user ? (
              <>
                {/* Badge de tipo de usuário */}
                <li className="nav-item">
                  <div 
                    className="d-flex align-items-center gap-1 px-2 py-1 rounded"
                    style={{
                      color: '#fff',
                      fontSize: '0.8rem',
                      fontWeight: '500'
                    }}
                  >
                    <Icon name={userType === 'company' ? 'building-2' : 'user'} />
                    <span>
                      {userType === 'company' ? 'Empresa' : 'Cliente'}
                    </span>
                  </div>
                </li>
                
                <li className="nav-item dropdown">
                  <button
                    type="button"
                    className="nav-link dropdown-toggle fw-500 border-0 bg-transparent"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                  >
                    Olá, {user.displayName || user.email?.split('@')[0]}
                  </button>
                  <ul className="dropdown-menu dropdown-menu-end" style={{ border: 'none', boxShadow: '0 4px 16px rgba(0,0,0,0.15)', borderRadius: '8px' }}>
                    <li>
                      <Link className="dropdown-item" href={userType === 'company' ? '/dashboard/perfil' : '/usuario'} style={{ padding: '0.75rem 1rem' }}>
                        <Icon name="user" className="me-2" />
                        Meu perfil
                      </Link>
                    </li>
                    {userType === 'company' && (
                      <li>
                        <Link className="dropdown-item" href="/dashboard" style={{ padding: '0.75rem 1rem' }}>
                          <Icon name="layout-dashboard" className="me-2" />
                          Painel
                        </Link>
                      </li>
                    )}
                    {userType === 'company' && (
                      <li>
                        <Link className="dropdown-item" href="/usuario" style={{ padding: '0.75rem 1rem' }}>
                          <Icon name="ticket" className="me-2" />
                          Meus ingressos
                        </Link>
                      </li>
                    )}
                    <li>
                      <Link className="dropdown-item" href="/configuracoes" style={{ padding: '0.75rem 1rem' }}>
                        <Icon name="settings" className="me-2" />
                        Configurações
                      </Link>
                    </li>
                    <li><hr className="dropdown-divider" /></li>
                    <li>
                      <button 
                        className="dropdown-item text-danger" 
                        onClick={() => setShowLogoutModal(true)}
                        style={{ 
                          padding: '0.75rem 1rem',
                          border: 'none',
                          background: 'transparent',
                          width: '100%',
                          textAlign: 'left',
                          cursor: 'pointer'
                        }}
                      >
                        <Icon name="log-out" className="me-2" />
                        Sair
                      </button>
                    </li>
                  </ul>
                </li>
              </>
            ) : (
              <li className="nav-item">
                <Link 
                  className={`nav-link fw-500 ${isActive('/login') ? 'active' : ''}`}
                  aria-current={isActive('/login') ? 'page' : undefined}
                  href="/login"
                >
                  Entrar
                </Link>
              </li>
            )}
          </ul>
        </div>
      </div>
      <LogoutConfirmModal isOpen={showLogoutModal} onClose={() => setShowLogoutModal(false)} />
    </nav>
  );
}
