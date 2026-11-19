import { formatCode } from '../../../domain/product/productCodes.js';
import type { CsvRow } from '../../../infrastructure/browser/downloadCsv.js';
import { describeBadge, type ProductListItem } from './productListItem.js';

const HEADER: CsvRow = [
  'Produto',
  'Marca',
  'Detalhe',
  'Código',
  'EAN',
  'Categoria',
  'Estoque',
  'Unidade',
  'Estoque mínimo',
  'Preço de custo',
  'Preço Pix/dinheiro',
  'Preço no cartão',
  'Preço "de" no cartão (promoção)',
  'Fim da promoção',
  'Status',
  'Aparece no catálogo',
];

// Dinheiro com vírgula e duas casas, sem "R$" nem milhar: "1290,00" abre
// como número no Excel em português.
function formatMoney(cents: number | null): string {
  if (cents === null) return '';
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  });
}

// O último dia da promoção, no horário da loja: "10/11/2026".
function formatEndDate(isoDate: string | null): string {
  if (isoDate === null) return '';
  return new Date(isoDate).toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
  });
}

/** Linhas da planilha "Exportar planilha (CSV)", com o cabeçalho. */
export function buildProductCsvRows(
  items: readonly ProductListItem[],
): CsvRow[] {
  return [
    HEADER,
    ...items.map(({ product, stock, badge }): CsvRow => [
      product.name,
      product.brand,
      product.variant,
      formatCode(product.code),
      product.barcode,
      product.category,
      stock?.currentStock,
      stock?.unit,
      stock?.minStock,
      formatMoney(product.costPrice),
      formatMoney(product.pixPrice),
      formatMoney(product.basePrice),
      formatMoney(product.originalPrice ?? null),
      formatEndDate(product.promotionEndsAt ?? null),
      describeBadge(badge),
      product.isActiveInCatalog ? 'Sim' : 'Não',
    ]),
  ];
}
