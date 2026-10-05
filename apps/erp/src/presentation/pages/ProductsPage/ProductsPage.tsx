import { useCallback, useMemo, useRef, useState } from 'react';
import { useProducts } from '../../../application/product/useProducts.js';
import type { Product } from '../../../domain/product/product.types.js';
import { DeleteProductDialog } from '../../components/DeleteProductDialog/DeleteProductDialog.js';
import { ProductModal } from '../../components/ProductModal/ProductModal.js';
import {
  StatusToast,
  type ToastMessage,
} from '../../components/StatusToast/StatusToast.js';
import { PHONE_MEDIA_QUERY, useMediaQuery } from '../../hooks/useMediaQuery.js';
import { ProductCardList } from './ProductCardList.js';
import { matchesProductSearch } from './productSearch.js';
import styles from './ProductsPage.module.css';
import { useProductDeletion } from './useProductDeletion.js';

const PAGE_SIZE = 6;

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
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

function IconSearch() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function IconEdit() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6M14 11v6M9 6V4h6v2" />
    </svg>
  );
}

function IconBox() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    </svg>
  );
}

function IconImage() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

interface ProductRowProps {
  product: Product;
  onEdit: (product: Product) => void;
  onDelete: (product: Product, trigger: HTMLElement) => void;
}

function ProductRow({ product, onEdit, onDelete }: ProductRowProps) {
  return (
    <tr className={styles.tableRow}>
      <td className={styles.checkboxCell}>
        <input type="checkbox" className={styles.checkbox} />
      </td>

      {/* Produto & Marca */}
      <td>
        <div className={styles.productCell}>
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className={styles.productThumb}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          ) : (
            <div className={styles.productThumbPlaceholder}>
              <IconImage />
            </div>
          )}
          <div>
            <div className={styles.productName}>{product.name}</div>
            {product.description && (
              <div className={styles.productDesc}>{product.description}</div>
            )}
          </div>
        </div>
      </td>

      {/* Cadastrado em */}
      <td>
        <div className={styles.skuPrimary}>
          {new Date(product.createdAt).toLocaleDateString('pt-BR')}
        </div>
        <div className={styles.skuSecondary}>
          {new Date(product.createdAt).toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </div>
      </td>

      {/* Categoria */}
      <td>
        <span className={styles.categoryPill}>{product.category}</span>
      </td>

      {/* Preço de custo */}
      <td>
        <div className={styles.priceSub}>R$</div>
        <div className={styles.priceMain}>{formatPrice(product.costPrice)}</div>
      </td>

      {/* Preço de venda */}
      <td>
        <div className={styles.priceSub}>R$</div>
        <div className={styles.priceMain} style={{ fontSize: '1.0625rem' }}>
          {formatPrice(product.sellingPrice)}
        </div>
      </td>

      {/* Status */}
      <td>
        <span
          className={`${styles.statusBadge} ${product.isActiveInCatalog ? styles.active : styles.inactive}`}
        >
          {product.isActiveInCatalog ? 'Ativo' : 'Inativo'}
        </span>
      </td>

      {/* Ações */}
      <td>
        <div className={styles.actions}>
          {/* O nome do produto no rótulo diz ao leitor de tela qual linha o
              botão edita ou exclui. */}
          <button
            className={styles.actionBtn}
            title="Editar"
            aria-label={`Editar ${product.name}`}
            onClick={() => onEdit(product)}
          >
            <IconEdit />
          </button>
          <button
            className={`${styles.actionBtn} ${styles.danger}`}
            title="Excluir"
            aria-label={`Excluir ${product.name}`}
            onClick={(e) => onDelete(product, e.currentTarget)}
          >
            <IconTrash />
          </button>
        </div>
      </td>
    </tr>
  );
}

export function ProductsPage() {
  const { products, loading, error, refetch } = useProducts();
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [feedback, setFeedback] = useState<ToastMessage | null>(null);
  // Estável: o aviso reinicia a contagem para sumir se ela mudar.
  const dismissFeedback = useCallback(() => setFeedback(null), []);

  // O formulário e a confirmação de exclusão fecham ao terminar; sem o
  // aviso, não fica claro que deu certo. Cadastro, edição e exclusão usam o
  // mesmo aviso, e um novo substitui o anterior.
  function handleProductChanged(text: string) {
    refetch();
    setFeedback((prev) => ({
      id: (prev?.id ?? 0) + 1,
      text,
    }));
  }

  // O produto novo entra no topo da lista: a página volta para a primeira,
  // onde ele aparece junto com o aviso.
  function handleProductCreated() {
    setPage(1);
    handleProductChanged('Produto cadastrado');
  }

  // O produto em edição foi excluído (em outra aba ou por outra pessoa): a
  // lista recarrega sem ele. O foco vai para o título, porque o "Editar"
  // que abriu o formulário sai da lista junto com o produto.
  function handleEditedProductGone() {
    refetch();
    titleRef.current?.focus();
  }

  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const deletion = useProductDeletion({
    onDeleted: () => handleProductChanged('Produto excluído'),
    focusAfterDeleteRef: titleRef,
  });

  // A categoria filtrada continua entre as opções mesmo quando nenhum
  // produto a tem mais (o último mudou de categoria ou saiu da lista). Fora
  // das opções, o campo mostraria "Todas as categorias" com a lista vazia.
  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          [...products.map((p) => p.category), categoryFilter].filter(Boolean),
        ),
      ).sort(),
    [products, categoryFilter],
  );

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (!matchesProductSearch(p, search)) return false;
      if (categoryFilter && p.category !== categoryFilter) return false;
      if (statusFilter === 'ativo' && !p.isActiveInCatalog) return false;
      if (statusFilter === 'inativo' && p.isActiveInCatalog) return false;
      return true;
    });
  }, [products, search, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  // A lista encolhe quando um produto editado sai do filtro ou da lista: a
  // página guardada acompanha a última que sobrou, para "Anterior" e um novo
  // crescimento da lista não partirem de uma página que não existe mais.
  if (page > totalPages) setPage(totalPages);
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  // No celular, os produtos aparecem em cartões. Com eles na tela, a tabela
  // só fica escondida: é ela que mostra os avisos de carregando, erro e lista
  // vazia, no celular e no computador.
  const showCards = isPhone && !loading && !error && pageItems.length > 0;

  const activeCount = products.filter((p) => p.isActiveInCatalog).length;
  const inactiveCount = products.length - activeCount;

  function handleSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  function handleFilter() {
    setPage(1);
  }

  function renderPagination() {
    if (totalPages <= 1) return null;
    const pages: (number | '...')[] = [];

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('...');
      for (
        let i = Math.max(2, currentPage - 1);
        i <= Math.min(totalPages - 1, currentPage + 1);
        i++
      ) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }

    return (
      <>
        <button
          className={styles.pageBtn}
          disabled={currentPage === 1}
          onClick={() => setPage(currentPage - 1)}
        >
          Anterior
        </button>
        {pages.map((p, i) =>
          p === '...' ? (
            <span key={`dots-${i}`} className={styles.pageDots}>
              ...
            </span>
          ) : (
            <button
              key={p}
              className={`${styles.pageBtn}${currentPage === p ? ` ${styles.active}` : ''}`}
              onClick={() => setPage(p as number)}
            >
              {p}
            </button>
          ),
        )}
        <button
          className={styles.pageBtn}
          disabled={currentPage === totalPages}
          onClick={() => setPage(currentPage + 1)}
        >
          Próxima
        </button>
      </>
    );
  }

  return (
    <div className={styles.page}>
      {/* ── Cabeçalho ── */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 ref={titleRef} className={styles.pageTitle} tabIndex={-1}>
            Catálogo de Produtos
            <br />& Gestão de Preços
          </h1>
          <div className={styles.pageStats}>
            <span className={styles.statDot} />
            <span>{products.length} produtos cadastrados</span>
            <span className={styles.statSep}>•</span>
            <span style={{ color: '#16a34a' }}>{activeCount} ativos</span>
            {inactiveCount > 0 && (
              <>
                <span className={styles.statSep}>•</span>
                <span style={{ color: 'var(--color-text-muted)' }}>
                  {inactiveCount} inativos
                </span>
              </>
            )}
          </div>
        </div>

        <div className={styles.headerActions}>
          <button className={styles.btnSecondary}>
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Reajuste em Lote
          </button>
          <button
            className={styles.btnPrimary}
            onClick={() => setShowModal(true)}
          >
            <IconPlus />
            {/* Um único item do flex, para o espaço antes do atalho continuar
                o mesmo do texto corrido no computador. */}
            <span>
              Novo Produto<span className={styles.shortcutHint}> [F6]</span>
            </span>
          </button>
        </div>
      </div>

      {/* ── Cards de alerta ── */}
      <div className={styles.alertCards}>
        <div className={`${styles.alertCard} ${styles.yellow}`}>
          <div className={styles.alertIconWrap}>
            <IconTag />
          </div>
          <div className={styles.alertContent}>
            <div className={styles.alertMeta}>
              <span className={styles.alertType}>Produtos ativos</span>
              <span className={`${styles.alertBadge} ${styles.yellow}`}>
                Ativo
              </span>
            </div>
            <div className={styles.alertValue}>{activeCount}</div>
            <div className={styles.alertDesc}>
              Disponíveis no catálogo público e PDV
            </div>
          </div>
          <button className={styles.alertAction}>Ver todos →</button>
        </div>

        <div className={`${styles.alertCard} ${styles.red}`}>
          <div className={styles.alertIconWrap}>
            <IconAlertTriangle />
          </div>
          <div className={styles.alertContent}>
            <div className={styles.alertMeta}>
              <span className={styles.alertType}>Inativos / Ocultos</span>
              <span className={`${styles.alertBadge} ${styles.red}`}>
                Atenção
              </span>
            </div>
            <div className={styles.alertValue}>{inactiveCount}</div>
            <div className={styles.alertDesc}>
              Não aparecem no catálogo e PDV
            </div>
          </div>
          <button className={styles.alertAction}>Revisar →</button>
        </div>
      </div>

      {/* ── Filtros ── */}
      {/* Sem rótulo visível, cada campo tem nome para o leitor de tela: depois
          de escolher, ele leria só "Ativo", que parece o status de um produto. */}
      <div className={styles.filters}>
        <div className={styles.searchWrap}>
          <span className={styles.searchIcon}>
            <IconSearch />
          </span>
          <input
            type="text"
            className={styles.searchInput}
            aria-label="Buscar produtos"
            placeholder="Buscar por nome, descrição ou categoria... [F2]"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
          <span className={styles.searchBadge}>F2</span>
        </div>

        <div className={styles.filterDivider} />

        <select
          className={styles.filterSelect}
          aria-label="Filtrar por categoria"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            handleFilter();
          }}
        >
          <option value="">Todas as categorias</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          className={styles.filterSelect}
          aria-label="Filtrar por status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            handleFilter();
          }}
        >
          <option value="">Status: Todos</option>
          <option value="ativo">Ativo</option>
          <option value="inativo">Inativo</option>
        </select>
      </div>

      {/* ── Tabela ── */}
      <div className={styles.tableWrapper}>
        {showCards && (
          <ProductCardList
            products={pageItems}
            onEdit={setEditingProduct}
            onDelete={deletion.open}
          />
        )}
        <table className={styles.table} hidden={showCards}>
          <thead>
            <tr>
              <th className={styles.checkboxCell}></th>
              <th>Produto &amp; Marca</th>
              <th>Cadastrado em</th>
              <th>Categoria</th>
              <th>P. Custo</th>
              <th>Preço de Venda</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr className={styles.stateRow}>
                <td colSpan={8}>
                  <div className={styles.emptyIcon}>
                    <IconBox />
                  </div>
                  Carregando produtos...
                </td>
              </tr>
            )}
            {!loading && error && (
              <tr className={styles.stateRow}>
                <td colSpan={8} style={{ color: 'var(--color-danger)' }}>
                  {error}
                </td>
              </tr>
            )}
            {!loading && !error && pageItems.length === 0 && (
              <tr className={styles.stateRow}>
                <td colSpan={8}>
                  <div className={styles.emptyIcon}>
                    <IconBox />
                  </div>
                  {search || categoryFilter || statusFilter
                    ? 'Nenhum produto encontrado para os filtros aplicados.'
                    : 'Nenhum produto cadastrado ainda. Clique em "Novo Produto" para começar.'}
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              pageItems.map((product) => (
                <ProductRow
                  key={product.id}
                  product={product}
                  onEdit={setEditingProduct}
                  onDelete={deletion.open}
                />
              ))}
          </tbody>
        </table>

        {/* Paginação */}
        <div className={styles.tableFooter}>
          <div className={styles.footerInfo}>
            {filtered.length > 0 && (
              <>
                Exibindo {(currentPage - 1) * PAGE_SIZE + 1} a{' '}
                {Math.min(currentPage * PAGE_SIZE, filtered.length)} de{' '}
                {filtered.length} produtos
              </>
            )}
            <span className={styles.syncBadge}>
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <polyline points="13 2 13 9 20 9" />
                <polyline points="11 22 11 15 4 15" />
                <path d="M3.29 13a9 9 0 1 0 .49-4.56" />
              </svg>
              Preços sincronizam em tempo real com o PDV
            </span>
          </div>
          <div className={styles.pagination}>{renderPagination()}</div>
        </div>
      </div>

      {/* ── Barra de atalhos ── */}
      <div className={styles.shortcutsBar}>
        <span className={styles.shortcutsLabel}>Atalhos operacionais:</span>
        <div className={styles.shortcutsList}>
          {[
            { key: 'F2', label: 'Busca' },
            { key: 'F6', label: 'Novo Item' },
            { key: 'F8', label: 'Imprimir Etiquetas' },
            { key: 'ESC', label: 'Limpar filtro' },
          ].map(({ key, label }) => (
            <span key={key} className={styles.shortcutItem}>
              <span className={styles.kbd}>{key}</span> {label}
            </span>
          ))}
        </div>
        <div className={styles.eanStatus}>
          <span className={styles.eanDot} />
          Leitor EAN pronto
        </div>
      </div>

      {/* ── Modal ── */}
      {showModal && (
        <ProductModal
          onClose={() => setShowModal(false)}
          onSuccess={handleProductCreated}
        />
      )}
      {/* A key remonta o formulário quando outro produto é aberto: os campos
          começam com os dados dele, e não com os do produto anterior. */}
      {editingProduct && (
        <ProductModal
          key={editingProduct.id}
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSuccess={() => handleProductChanged('Produto atualizado')}
          onProductGone={handleEditedProductGone}
        />
      )}

      {deletion.productToDelete && (
        <DeleteProductDialog
          product={deletion.productToDelete}
          onCancel={deletion.cancel}
          onDeleted={deletion.finish}
        />
      )}

      <StatusToast message={feedback} onDismiss={dismissFeedback} />
    </div>
  );
}
