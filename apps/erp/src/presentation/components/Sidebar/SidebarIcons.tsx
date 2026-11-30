import type { ReactNode } from 'react';

// Ícones do menu lateral: a loja da marca e os das telas de gestão (arquivo,
// estoque e controles). Todos são decorativos: o nome vem do texto ao lado.

function Icon({ size = 20, children }: { size?: number; children: ReactNode }) {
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
    >
      {children}
    </svg>
  );
}

// A mesma fachada do chip de lojas do topo, no tamanho da marca.
export function IconStorefront({ size = 28 }: { size?: number }) {
  return (
    <Icon size={size}>
      <path d="M3 9l1.5-5h15L21 9" />
      <path d="M3 9h18v1a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z" />
      <path d="M5 13v8h14v-8" />
      <path d="M10 21v-4h4v4" />
    </Icon>
  );
}

// Casa: o Início, o painel de vendas.
export function IconHome() {
  return (
    <Icon>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9v12h14V9" />
      <path d="M10 21v-6h4v6" />
    </Icon>
  );
}

export function IconArchive() {
  return (
    <Icon>
      <rect x="2" y="3" width="20" height="5" rx="1" />
      <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
      <path d="M10 12h4" />
    </Icon>
  );
}

export function IconWarehouse() {
  return (
    <Icon>
      <path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z" />
      <path d="M6 18h12" />
      <path d="M6 14h12" />
      <rect x="6" y="10" width="12" height="12" />
    </Icon>
  );
}

// Relógio com a seta de voltar: o histórico de vendas.
export function IconHistory() {
  return (
    <Icon>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l4 2" />
    </Icon>
  );
}

// Caderninho do fiado.
export function IconNotebook() {
  return (
    <Icon>
      <path d="M4 4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <path d="M8 2v20" />
      <path d="M12 7h4" />
      <path d="M12 11h4" />
    </Icon>
  );
}

export function IconClose() {
  return (
    <Icon>
      <path d="M18 6 6 18M6 6l12 12" />
    </Icon>
  );
}
