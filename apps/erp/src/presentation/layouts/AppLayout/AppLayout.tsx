import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router';
import { useWorkSession } from '../../../application/session/useWorkSession.js';
import { Navbar } from '../../components/Navbar/Navbar.js';
import { Sidebar } from '../../components/Sidebar/Sidebar.js';
import styles from './AppLayout.module.css';

// Mesmo breakpoint dos módulos CSS: a partir dele o menu lateral é fixo.
const DESKTOP_MEDIA_QUERY = '(min-width: 768px)';

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const wasMenuOpen = useRef(false);
  const { session, currentStore, selectStore } = useWorkSession();

  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // Quando a gaveta fecha (Esc, fundo, X ou escolha de página), o foco volta
  // ao botão que a abriu, para teclado e leitor de tela não se perderem.
  useEffect(() => {
    if (wasMenuOpen.current && !menuOpen) menuButtonRef.current?.focus();
    wasMenuOpen.current = menuOpen;
  }, [menuOpen]);

  // Se a tela crescer com a gaveta aberta (girar o tablet, redimensionar a
  // janela), o menu volta a ser fixo e o conteúdo não pode continuar inerte.
  // O jsdom dos testes não tem matchMedia.
  useEffect(() => {
    const desktop = window.matchMedia?.(DESKTOP_MEDIA_QUERY);
    if (!desktop) return;
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMenuOpen(false);
    };
    desktop.addEventListener('change', handleChange);
    return () => desktop.removeEventListener('change', handleChange);
  }, []);

  return (
    <div className={styles.root}>
      <Sidebar
        open={menuOpen}
        onClose={closeMenu}
        cashSession={session?.cashSession ?? null}
      />
      {/* Com a gaveta aberta, o resto da tela fica inerte: foco e leitor de
          tela ficam só no menu. */}
      <div className={styles.content} inert={menuOpen}>
        <Navbar
          menuOpen={menuOpen}
          onMenuClick={openMenu}
          menuButtonRef={menuButtonRef}
          session={session}
          currentStore={currentStore}
          onSelectStore={selectStore}
        />
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
