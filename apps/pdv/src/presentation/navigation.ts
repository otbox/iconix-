// O PDV não usa rotas: a janela do Tauri não tem barra de endereço, então o
// menu só troca o conteúdo da área principal.
export type SectionId =
  'sale' | 'salesHistory' | 'productsAndPrices' | 'cashClosing' | 'settings';

export const SECTION_LABELS: Record<SectionId, string> = {
  sale: 'Caixa PDV',
  salesHistory: 'Histórico de Vendas',
  productsAndPrices: 'Produtos & Preços',
  cashClosing: 'Fechamento de Caixa',
  settings: 'Configurações',
};

/**
 * Seções do menu, na ordem do v2 simplificado (Venda, Catálogo, Histórico,
 * Turno). Configurações saiu do menu: as do terminal são da TECH-02 (#151).
 */
export const MENU_SECTIONS: readonly SectionId[] = [
  'sale',
  'productsAndPrices',
  'salesHistory',
  'cashClosing',
];

/** Seções que já abrem tela pronta (as outras mostram "Em construção"). */
const READY_SECTIONS: ReadonlySet<SectionId> = new Set<SectionId>(['sale']);

/**
 * O que o menu mostra: sem as seções em construção, só as que têm tela.
 * Quem chama passa `LAYOUT_OPTIONS.showSectionsUnderConstruction`.
 */
export function visibleMenuSections(
  showSectionsUnderConstruction: boolean,
): SectionId[] {
  return MENU_SECTIONS.filter(
    (section) => showSectionsUnderConstruction || READY_SECTIONS.has(section),
  );
}

/** O que cada página "Em construção" vai ter e do que depende. */
export const UNDER_CONSTRUCTION_NOTES: Record<
  Exclude<SectionId, 'sale'>,
  string
> = {
  salesHistory:
    'Aqui vão aparecer as vendas gravadas neste terminal, com o número, o total e se já foram enviadas.',
  productsAndPrices:
    'O cadastro de produtos e preços é feito no ERP. Aqui o caixa só vai consultar a cópia local do catálogo, quando a API local tiver os produtos.',
  cashClosing:
    'O fechamento depende da sessão de caixa (abertura, sangria, suprimento e conferência), que ainda não existe.',
  settings: 'As configurações do terminal ainda não têm tela no Figma.',
};

// F8 só imprime na venda registrada (o botão "Imprimir Cupom" mostra a
// tecla); na venda em andamento ele não faz nada. F10 troca o operador, como
// o "Trocar Operador F10" do Figma.
export type ShortcutKey = 'F2' | 'F4' | 'F8' | 'F10' | 'Escape' | 'Enter';

const SHORTCUT_KEYS = new Set<string>([
  'F2',
  'F4',
  'F8',
  'F10',
  'Escape',
  'Enter',
]);

/** Teclas que o caixa trata; Ctrl, Alt e Cmd ficam para o sistema. */
export function toShortcutKey(event: KeyboardEvent): ShortcutKey | null {
  if (event.ctrlKey || event.altKey || event.metaKey) return null;
  return SHORTCUT_KEYS.has(event.key) ? (event.key as ShortcutKey) : null;
}
