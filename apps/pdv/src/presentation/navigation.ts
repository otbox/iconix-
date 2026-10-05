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

export type ShortcutKey = 'F2' | 'F4' | 'F8' | 'Escape' | 'Enter';

const SHORTCUT_KEYS = new Set<string>(['F2', 'F4', 'F8', 'Escape', 'Enter']);

/** Teclas que o caixa trata; Ctrl, Alt e Cmd ficam para o sistema. */
export function toShortcutKey(event: KeyboardEvent): ShortcutKey | null {
  if (event.ctrlKey || event.altKey || event.metaKey) return null;
  return SHORTCUT_KEYS.has(event.key) ? (event.key as ShortcutKey) : null;
}
