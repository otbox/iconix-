import type { ReactNode } from 'react';

// Ícones da tela de Estoque, no traço dos ícones do Figma. Todos são
// decorativos: o nome vem do texto ao lado ou do rótulo do botão.

function Icon({
  size = 16,
  strokeWidth = 2,
  children,
}: {
  size?: number;
  strokeWidth?: number;
  children: ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function IconHistory() {
  return (
    <Icon>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </Icon>
  );
}

export function IconChecklist() {
  return (
    <Icon>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 9h5M7 13h3" />
      <path d="m13 15 2 2 3-4" />
    </Icon>
  );
}

export function IconPlusCircle({ size = 16 }: { size?: number }) {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v8M8 12h8" />
    </Icon>
  );
}

export function IconPlus() {
  return (
    <Icon size={14} strokeWidth={2.5}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  );
}

export function IconAlertTriangle() {
  return (
    <Icon size={20}>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <path d="M12 9v4M12 17h.01" />
    </Icon>
  );
}

export function IconInbox() {
  return (
    <Icon size={20}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18" />
      <path d="M12 12v5M9.5 14.5 12 17l2.5-2.5" />
    </Icon>
  );
}

export function IconVerified() {
  return (
    <Icon size={20}>
      <path d="M12 2.5 14.4 4l2.8-.2.9 2.7 2.3 1.6-.9 2.7.9 2.7-2.3 1.6-.9 2.7-2.8-.2L12 19.5 9.6 18l-2.8.2-.9-2.7L3.6 14l.9-2.7-.9-2.7 2.3-1.6.9-2.7 2.8.2z" />
      <path d="m9 11 2 2 4-4" />
    </Icon>
  );
}

export function IconBarcode() {
  return (
    <Icon size={18}>
      <path d="M3 5v14M7 5v14M11 5v14M14 5v14M17 5v14M21 5v14" />
    </Icon>
  );
}

export function IconShapes() {
  return (
    <Icon>
      <path d="M8.3 10a.7.7 0 0 1-.63-1.05l3.7-6.33a.7.7 0 0 1 1.26 0l3.7 6.33A.7.7 0 0 1 15.7 10z" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <circle cx="17.5" cy="17.5" r="3.5" />
    </Icon>
  );
}

export function IconFilterLines() {
  return (
    <Icon>
      <path d="M3 6h18M7 12h10M10 18h4" />
    </Icon>
  );
}

export function IconShelf({ size = 16 }: { size?: number }) {
  return (
    <Icon size={size}>
      <rect x="4" y="3" width="16" height="18" rx="1" />
      <path d="M4 9h16M4 15h16" />
      <path d="M8 6h3M8 12h2M8 18h4" />
    </Icon>
  );
}

export function IconBell() {
  return (
    <Icon>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </Icon>
  );
}

export function IconRefresh() {
  return (
    <Icon size={18}>
      <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
      <path d="M21 3v5h-5" />
    </Icon>
  );
}

export function IconMoreVertical() {
  return (
    <Icon size={18} strokeWidth={3}>
      <path d="M12 5h.01M12 12h.01M12 19h.01" />
    </Icon>
  );
}

export function IconKeyboard() {
  return (
    <Icon>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M18 13h.01M8 16h8" />
    </Icon>
  );
}

export function IconPrinter() {
  return (
    <Icon>
      <path d="M6 9V2h12v7" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </Icon>
  );
}

export function IconDownload() {
  return (
    <Icon>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
      <path d="M12 15V3" />
    </Icon>
  );
}

export function IconChevronRight() {
  return (
    <Icon size={14}>
      <path d="m9 18 6-6-6-6" />
    </Icon>
  );
}

export function IconArrowRight() {
  return (
    <Icon size={14}>
      <path d="M5 12h14M12 5l7 7-7 7" />
    </Icon>
  );
}

export function IconClose() {
  return (
    <Icon size={18}>
      <path d="M18 6 6 18M6 6l12 12" />
    </Icon>
  );
}

export function IconImage() {
  return (
    <Icon size={18} strokeWidth={1.5}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="m21 15-5-5L5 21" />
    </Icon>
  );
}

export function IconBox() {
  return (
    <Icon size={32} strokeWidth={1.5}>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    </Icon>
  );
}
