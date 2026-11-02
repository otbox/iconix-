import { Badge } from '../../components/Badge/Badge.js';
import styles from './ProductsSummaryCards.module.css';

function IconTag() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  );
}

function IconAlertTriangle() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

// Os dois primeiros como exemplo: "Ex: Caixinha BT, Mouse Pad".
const EXAMPLES_SHOWN = 2;

function describeExamples(names: readonly string[]): string | null {
  if (names.length === 0) return null;
  const shown = names.slice(0, EXAMPLES_SHOWN).join(', ');
  return names.length > EXAMPLES_SHOWN ? `Ex: ${shown}...` : `Ex: ${shown}`;
}

interface ProductsSummaryCardsProps {
  /** Nomes dos produtos em promoção, na ordem da lista. */
  promotionNames: readonly string[];
  /** Nomes dos produtos abaixo do mínimo, na ordem da lista. */
  lowStockNames: readonly string[];
  onShowPromotions: () => void;
  onShowLowStock: () => void;
}

// "PROMOÇÕES VIGENTES" e "ALERTA REPOSIÇÃO" do Figma. Os links aplicam o
// filtro do card na lista abaixo, e o rótulo diz isso: o "Repor estoque →"
// do Figma virou "Ver estoque baixo →", porque ele não registra entrada
// (#259): leva à tela de Estoque já filtrada pela situação crítica. Os
// produtos fora do catálogo continuam achados pelo filtro Status.
export function ProductsSummaryCards({
  promotionNames,
  lowStockNames,
  onShowPromotions,
  onShowLowStock,
}: ProductsSummaryCardsProps) {
  const promotions = promotionNames.length;
  const critical = lowStockNames.length;
  const promotionExamples = describeExamples(promotionNames);
  const criticalExamples = describeExamples(lowStockNames);

  return (
    <div className={styles.cards}>
      <section
        className={`${styles.card} ${styles.yellow}`}
        aria-label="Promoções vigentes"
      >
        <div className={styles.iconWrap} aria-hidden="true">
          <IconTag />
        </div>
        <div className={styles.content}>
          <div className={styles.meta}>
            <span className={styles.type}>Promoções vigentes</span>
            <Badge variant="highlight">Ativas</Badge>
          </div>
          <p className={styles.valueLine}>
            <span className={styles.value}>
              {promotions === 1 ? '1 produto' : `${promotions} produtos`}
            </span>
            {promotionExamples && (
              <span className={styles.examples}>{promotionExamples}</span>
            )}
          </p>
        </div>
        <button
          type="button"
          className={styles.action}
          onClick={onShowPromotions}
        >
          Ver todos
          <span className="visually-hidden"> os produtos em promoção</span>
          <span aria-hidden="true"> →</span>
        </button>
      </section>

      <section
        className={`${styles.card} ${styles.red}`}
        aria-label="Alerta de reposição"
      >
        <div className={styles.iconWrap} aria-hidden="true">
          <IconAlertTriangle />
        </div>
        <div className={styles.content}>
          <div className={styles.meta}>
            <span className={styles.type}>Alerta reposição</span>
            <Badge variant="restock">Atenção</Badge>
          </div>
          <p className={styles.valueLine}>
            <span className={styles.value}>
              {critical === 1 ? '1 crítico' : `${critical} críticos`}
            </span>
            {criticalExamples && (
              <span className={styles.examples}>{criticalExamples}</span>
            )}
          </p>
        </div>
        <button
          type="button"
          className={styles.action}
          onClick={onShowLowStock}
        >
          Ver estoque baixo
          <span className="visually-hidden">
            : ir para o estoque com os produtos abaixo do mínimo
          </span>
          <span aria-hidden="true"> →</span>
        </button>
      </section>
    </div>
  );
}
