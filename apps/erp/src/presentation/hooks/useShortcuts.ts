import { useEffect, useRef } from 'react';
import {
  hasModifierKey,
  isModalLayerOpen,
  isSpaceOwner,
  isTypingTarget,
} from './keyboardContext.js';

export type ShortcutHandler = (event: KeyboardEvent) => void;

// Chave: o `event.key` da tecla ("F6", "F8", "Escape") ou "Space" para a
// barra de espaço.
export type ShortcutMap = Partial<Record<string, ShortcutHandler>>;

interface UseShortcutsOptions {
  // Desligado, nenhuma tecla dispara (ex.: enquanto a lista carrega).
  enabled?: boolean;
}

function shortcutName(event: KeyboardEvent): string {
  return event.key === ' ' ? 'Space' : event.key;
}

// Atalhos de teclado da página (F6 Novo Item, F8 Imprimir, Espaço Marcar...),
// como as barras de atalhos do Figma. Ficam quietos enquanto a pessoa digita
// num campo, com um diálogo aberto ou com Ctrl/Alt/Shift apertado, e não
// repetem com a tecla segurada. O Espaço também fica com botões, links e
// caixas de marcar, onde ele já tem ação própria. A tecla atendida tem a ação
// do navegador cancelada (o F6 iria para a barra de endereço, por exemplo).
//
// O F2 é da moldura: o topo leva o foco ao campo marcado com
// `data-page-search`. A página só precisa marcar a sua busca.
export function useShortcuts(
  shortcuts: ShortcutMap,
  { enabled = true }: UseShortcutsOptions = {},
): void {
  // As funções mudam a cada renderização; a escuta não precisa ser refeita.
  const shortcutsRef = useRef(shortcuts);
  useEffect(() => {
    shortcutsRef.current = shortcuts;
  });

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
      if (hasModifierKey(event)) return;

      const name = shortcutName(event);
      const handler = shortcutsRef.current[name];
      if (!handler) return;
      if (isTypingTarget(event.target) || isModalLayerOpen()) return;
      if (name === 'Space' && isSpaceOwner(event.target)) return;

      event.preventDefault();
      handler(event);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);
}
