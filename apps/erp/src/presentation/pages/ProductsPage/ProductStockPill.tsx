import { StockQuantityPill } from '../../components/StockQuantityPill/StockQuantityPill.js';
import type { ProductListItem } from './productListItem.js';

// Pílula da coluna Estoque, também no cartão do celular: "18 un." cinza ou,
// abaixo do mínimo, vermelha. A cor não é a única pista: o leitor de tela
// ouve o mínimo, e a linha ganha o selo Reposição. Sem o estoque carregado,
// não mostra nada.
export function ProductStockPill({ item }: { item: ProductListItem }) {
  const { stock, stockSituation } = item;
  if (!stock) return null;
  const critical = stockSituation === 'critical';
  return (
    <StockQuantityPill tone={critical ? 'critical' : 'normal'} dot>
      {stock.currentStock} {stock.unit}.
      {critical && (
        <span className="visually-hidden">
          , abaixo do mínimo de {stock.minStock}
        </span>
      )}
    </StockQuantityPill>
  );
}
