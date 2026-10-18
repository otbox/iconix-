import type { ReactNode } from 'react';

// Ícones do painel Nova Entrada & Movimentação, no traço dos ícones do Figma.
// São todos decorativos: o nome de cada controle vem do texto ao lado.

function Icon({ size = 16, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** Aba "Entrada por NF/Compra". */
export function IconPlusCircle() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </Icon>
  );
}

/** Aba "Ajuste Manual / Balanço". */
export function IconSwap() {
  return (
    <Icon>
      <path d="M4 8h14l-3-3M20 16H6l3 3" />
    </Icon>
  );
}

/** "1. Identificação do produto". */
export function IconClipboard() {
  return (
    <Icon>
      <rect x="6" y="4" width="12" height="17" rx="2" />
      <path d="M9 4h6v3H9zM9.5 14l2 2 3.5-4" />
    </Icon>
  );
}

/** "2. Dados da movimentação". */
export function IconReceipt() {
  return (
    <Icon>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 12h6" />
    </Icon>
  );
}

/** "3. Custos & precificação". */
export function IconCash() {
  return (
    <Icon>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
    </Icon>
  );
}

/** Compra com NF-e. */
export function IconTruck() {
  return (
    <Icon>
      <path d="M2 6h12v10H2zM14 10h4l3 3v3h-7" />
      <circle cx="6" cy="18" r="1.5" />
      <circle cx="17" cy="18" r="1.5" />
    </Icon>
  );
}

/** Devolução. */
export function IconReturn() {
  return (
    <Icon>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M14 9h-4v4M10 9l5 5" />
    </Icon>
  );
}

/** Ajuste / Quebra. */
export function IconBreakage() {
  return (
    <Icon>
      <path d="M4 7h10M6 7l1 13h6l1-13M8 4h4M17 10h4M17 14h4" />
    </Icon>
  );
}

/** Inventário Geral. */
export function IconArchive() {
  return (
    <Icon>
      <rect x="3" y="4" width="18" height="5" rx="1" />
      <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4" />
    </Icon>
  );
}

/** Resultado que fecha a conta e botão de confirmar. */
export function IconCheckCircle({ size = 18 }: { size?: number }) {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.5 2.5 4.5-5" />
    </Icon>
  );
}

/** Resultado ainda abaixo do mínimo. */
export function IconWarning() {
  return (
    <Icon size={18}>
      <path d="M12 3l10 18H2z" />
      <path d="M12 10v4M12 17.5v.01" />
    </Icon>
  );
}

/** "ESC ×". */
export function IconClose() {
  return (
    <Icon size={14}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Icon>
  );
}
