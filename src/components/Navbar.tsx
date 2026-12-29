'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { User } from 'firebase/auth';
import Spinner from './Spinner';
import { useToast } from './Toast';
import { LogoutConfirmModal } from './ui/LogoutConfirmModal';

interface UserDoc {
  type?: "person" | "company";
  name?: string;
  photoURL?: string;
}

export default function Navbar() {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [userType, setUserType] = useState<"person" | "company" | null>(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { warning } = useToast();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      setUser(user);
      setIsLoading(false);
      if (user) {
        try {
          const ref = doc(db, 'users', user.uid);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            const data = snap.data() as UserDoc;
            setUserType(data.type ?? null);
          } else {
            setUserType(null);
          }
        } catch {
          setUserType(null);
        }
      } else {
        setUserType(null);
      }
    });

    return () => unsubscribe();
  }, []);

  // Fecha o menu do celular ao trocar de página
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await auth.signOut();
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
    }
  };

  const isActive = (path: string) => {
    return pathname === path;
  };

  // Modo escuro removido a pedido

  if (isLoading) {
    return (
      <nav className="navbar navbar-expand-lg navbar-dark fixed-top" style={{ backgroundColor: '#ff7a00' }}>
        <div className="container">
          <Link className="navbar-brand fw-bold text-white" href="/" style={{ fontSize: '1.5rem', letterSpacing: '0.5px' }}>
            Tixio
          </Link>
          <div className="navbar-nav ms-auto">
            <span className="nav-link text-white d-flex align-items-center gap-2">
              <Spinner size={18} /> Carregando
            </span>
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav className="navbar navbar-expand-lg navbar-dark fixed-top" style={{ backgroundColor: '#ff7a00', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
      <div className="container">
        <Link className="navbar-brand fw-bold text-white" href="/" style={{ fontSize: 'clamp(1.125rem, 4vw, 1.5rem)', letterSpacing: '0.5px' }}>
          Tixio
        </Link>

        <button
          type="button"
          className="navbar-toggler border-0"
          onClick={() => setMenuOpen((open) => !open)}
          aria-controls="navbarNav"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className={`collapse navbar-collapse ${menuOpen ? 'show' : ''}`} id="navbarNav">
          <ul className="navbar-nav me-auto">
            <li className="nav-item">
              <Link 
                className={`nav-link text-white fw-500 ${isActive('/') ? 'active' : ''}`} 
                href="/"
                style={{ 
                  fontSize: '1rem',
                  padding: '0.75rem 1rem',
                  borderRadius: '6px',
                  transition: 'all 0.2s ease',
                  backgroundColor: isActive('/') ? 'rgba(255,255,255,0.15)' : 'transparent'
                }}
              >
                Início
              </Link>
            </li>
            <li className="nav-item">
              <Link 
                className={`nav-link text-white fw-500 ${isActive('/evento') ? 'active' : ''}`} 
                href="/evento"
                style={{ 
                  fontSize: '1rem',
                  padding: '0.75rem 1rem',
                  borderRadius: '6px',
                  transition: 'all 0.2s ease',
                  backgroundColor: isActive('/evento') ? 'rgba(255,255,255,0.15)' : 'transparent'
                }}
              >
                Eventos
              </Link>
            </li>
            {user && userType === 'company' && (
              <li className="nav-item">
                <Link 
                  className={`nav-link text-white fw-500 ${isActive('/dashboard') ? 'active' : ''}`} 
                  href="/dashboard"
                  style={{ 
                    fontSize: '1rem',
                    padding: '0.75rem 1rem',
                    borderRadius: '6px',
                    transition: 'all 0.2s ease',
                    backgroundColor: isActive('/dashboard') ? 'rgba(255,255,255,0.15)' : 'transparent'
                  }}
                >
                  Dashboard
                </Link>
              </li>
            )}
            {user && (
              <li className="nav-item">
                <Link 
                  className={`nav-link text-white fw-500 ${(userType === 'company' ? isActive('/dashboard/perfil') : isActive('/usuario')) ? 'active' : ''}`} 
                  href={userType === 'company' ? '/dashboard/perfil' : '/usuario'}
                  style={{ 
                    fontSize: '1rem',
                    padding: '0.75rem 1rem',
                    borderRadius: '6px',
                    transition: 'all 0.2s ease',
                    backgroundColor: (userType === 'company' ? isActive('/dashboard/perfil') : isActive('/usuario')) ? 'rgba(255,255,255,0.15)' : 'transparent'
                  }}
                >
                  Meu Perfil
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
                      backgroundColor: 'rgba(255,255,255,0.15)',
                      fontSize: '0.8rem',
                      fontWeight: '500'
                    }}
                  >
                    <i className={`fas ${userType === 'company' ? 'fa-building' : 'fa-user'} text-white`}></i>
                    <span className="text-white">
                      {userType === 'company' ? 'Empresa' : 'Cliente'}
                    </span>
                  </div>
                </li>
                
                <li className="nav-item dropdown">
                  <a 
                    className="nav-link dropdown-toggle text-white fw-500" 
                    href="#" 
                    role="button" 
                    data-bs-toggle="dropdown" 
                    aria-expanded="false"
                    style={{ 
                      fontSize: '1rem',
                      padding: '0.75rem 1rem',
                      borderRadius: '6px',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    Olá, {user.displayName || user.email?.split('@')[0]}
                  </a>
                  <ul className="dropdown-menu dropdown-menu-end" style={{ border: 'none', boxShadow: '0 4px 16px rgba(0,0,0,0.15)', borderRadius: '8px' }}>
                    <li>
                      <Link className="dropdown-item" href={userType === 'company' ? '/dashboard/perfil' : '/usuario'} style={{ padding: '0.75rem 1rem' }}>
                        <i className="fas fa-user me-2"></i>
                        Meu Perfil
                      </Link>
                    </li>
                    {userType === 'company' && (
                      <li>
                        <Link className="dropdown-item" href="/dashboard" style={{ padding: '0.75rem 1rem' }}>
                          <i className="fas fa-chart-line me-2"></i>
                          Dashboard
                        </Link>
                      </li>
                    )}
                    <li>
                      <Link className="dropdown-item" href="/configuracoes" style={{ padding: '0.75rem 1rem' }}>
                        <i className="fas fa-cog me-2"></i>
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
                        Sair
                      </button>
                    </li>
                  </ul>
                </li>
              </>
            ) : (
              <li className="nav-item">
                <Link 
                  className={`nav-link text-white fw-500 ${isActive('/login') ? 'active' : ''}`} 
                  href="/login"
                  style={{ 
                    fontSize: '1rem',
                    padding: '0.75rem 1rem',
                    borderRadius: '6px',
                    transition: 'all 0.2s ease',
                    backgroundColor: isActive('/login') ? 'rgba(255,255,255,0.15)' : 'transparent'
                  }}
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
