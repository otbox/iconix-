import type { Ref, RefObject } from 'react';
import { Link } from 'react-router';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { Button } from '../../components/Button/Button.js';
import { getButtonClassName } from '../../components/Button/buttonClassName.js';
import styles from './ProductsHeader.module.css';

function IconPercent() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="19" y1="5" x2="5" y2="19" />
      <circle cx="6.5" cy="6.5" r="2.5" />
      <circle cx="17.5" cy="17.5" r="2.5" />
    </svg>
  );
}

function IconSwap() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 20V4M3 8l4-4 4 4" />
      <path d="M17 4v16M13 16l4 4 4-4" />
    </svg>
  );
}

function IconPlus() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

interface ProductsHeaderProps {
  titleRef: Ref<HTMLHeadingElement>;
  /** Todos os produtos cadastrados, o número real do backend. */
  totalCount: number;
  promotionCount: number;
  lowStockCount: number;
  onBulkPrice: () => void;
  bulkPriceDisabled: boolean;
  onExport: () => void;
  onNewCategory: () => void;
  /** Abre o cadastro de fornecedores (#299). */
  onSuppliers: () => void;
  newProductRef: RefObject<HTMLButtonElement | null>;
  onNewProduct: () => void;
}

// Trilha, título, contadores e os botões do topo: os três do Figma, o
// "Nova Categoria" e "Fornecedores", que abrem as gestões de categorias e de
// fornecedores, e o atalho para a ordem das categorias no catálogo
// (PROVISÓRIO: o ERP ainda não tem Configurações).
export function ProductsHeader({
  titleRef,
  totalCount,
  promotionCount,
  lowStockCount,
  onBulkPrice,
  bulkPriceDisabled,
  onExport,
  onNewCategory,
  onSuppliers,
  newProductRef,
  onNewProduct,
}: ProductsHeaderProps) {
  return (
    <div className={styles.header}>
      {/* "Catálogo" não é link: o ERP não tem uma página só do catálogo. */}
      <nav aria-label="Trilha" className={styles.breadcrumbNav}>
        <ol className={styles.breadcrumb}>
          <li>Catálogo</li>
          <li aria-current="page">Produtos &amp; Gestão de Preços</li>
        </ol>
      </nav>
      <h1 ref={titleRef} className={styles.pageTitle} tabIndex={-1}>
        Catálogo de Produtos
        <br />& Gestão de Preços
      </h1>
      <p className={styles.pageStats}>
        <span className={styles.statDot} aria-hidden="true" />
        <span>{totalCount} produtos cadastrados</span>
        <span className={styles.statSep} aria-hidden="true">
          •
        </span>
        <span>{promotionCount} em promoção</span>
        <span className={styles.statSep} aria-hidden="true">
          •
        </span>
        <span>
          <span className={lowStockCount > 0 ? styles.statAlert : ''}>
            {lowStockCount}
          </span>{' '}
          com estoque baixo
        </span>
      </p>

      <div className={styles.headerActions}>
        <Button
          variant="outline"
          icon={<IconPercent />}
          disabled={bulkPriceDisabled}
          onClick={onBulkPrice}
        >
          Reajuste em Lote
        </Button>
        <button
          type="button"
          className={getButtonClassName('outline')}
          aria-keyshortcuts="F7"
          onClick={onExport}
        >
          <span className={styles.icon} aria-hidden="true">
            <IconSwap />
          </span>
          {/* Um item só do flex, como no "Novo Produto [F6]". A tecla vem
              no aria-keyshortcuts; o "[F7]" é só visual. */}
          <span>
            <span className={styles.shortcutHint} aria-hidden="true">
              [F7]{' '}
            </span>
            Exportar planilha
          </span>
        </button>
        <Button variant="outline" icon={<IconPlus />} onClick={onNewCategory}>
          Nova Categoria
        </Button>
        <Link
          to={ROUTE_PATHS.categoryOrder}
          className={getButtonClassName('outline')}
        >
          <span className={styles.icon} aria-hidden="true">
            <IconSwap />
          </span>
          Ordem das categorias
        </Link>
        <Button variant="outline" onClick={onSuppliers}>
          Fornecedores
        </Button>
        <button
          ref={newProductRef}
          type="button"
          className={getButtonClassName('primary')}
          aria-keyshortcuts="F6"
          onClick={onNewProduct}
        >
          <span className={styles.icon} aria-hidden="true">
            <IconPlus />
          </span>
          <span>
            Novo Produto
            <span className={styles.shortcutHint} aria-hidden="true">
              {' '}
              [F6]
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
