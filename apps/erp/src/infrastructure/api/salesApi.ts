import type {
  SaleDetail,
  SalePage,
  SalesFilters,
  TopProduct,
} from '../../domain/sale/sale.types.js';
import { requestBackend } from './backendApi.js';

// Histórico de vendas do backend. Sem dados de exemplo: se o backend não
// responde, o erro sobe e a tela mostra "Tentar novamente", nunca uma lista
// inventada.
const SALES_PATH = '/api/v1/sales';
const TOP_PRODUCTS_PATH = '/api/v1/sales/top-products';

/** Vendas por página, como a paginação da tela. */
export const SALES_PAGE_SIZE = 20;
/** Quantos produtos o "Mais Vendidos no Período" mostra. */
export const TOP_PRODUCTS_LIMIT = 5;

function periodQuery(filters: Pick<SalesFilters, 'from' | 'to'>) {
  return new URLSearchParams({ from: filters.from, to: filters.to });
}

export async function fetchSalesPage(filters: SalesFilters): Promise<SalePage> {
  const query = periodQuery(filters);
  if (filters.productId) query.set('productId', filters.productId);
  query.set('page', String(filters.page));
  query.set('limit', String(SALES_PAGE_SIZE));
  const res = await requestBackend(`${SALES_PATH}?${query}`);
  return (await res.json()) as SalePage;
}

/** Os mais vendidos respondem ao mesmo período da lista. */
export async function fetchTopProducts(
  filters: Pick<SalesFilters, 'from' | 'to'>,
): Promise<TopProduct[]> {
  const query = periodQuery(filters);
  query.set('limit', String(TOP_PRODUCTS_LIMIT));
  const res = await requestBackend(`${TOP_PRODUCTS_PATH}?${query}`);
  return (await res.json()) as TopProduct[];
}

/** A venda com os itens, ao abrir o detalhe. */
export async function fetchSaleDetail(id: string): Promise<SaleDetail> {
  const res = await requestBackend(`${SALES_PATH}/${encodeURIComponent(id)}`);
  return (await res.json()) as SaleDetail;
}
