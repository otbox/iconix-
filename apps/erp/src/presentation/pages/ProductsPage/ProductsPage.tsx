import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useProductExtras } from '../../../application/product/useProductExtras.js';
import { useProducts } from '../../../application/product/useProducts.js';
import { useStock } from '../../../application/stock/useStock.js';
import { isValidGtin } from '../../../domain/product/gtin.js';
import type { Product } from '../../../domain/product/product.types.js';
import { regularPrices } from '../../../domain/product/promotion.js';
import { downloadCsv } from '../../../infrastructure/browser/downloadCsv.js';
import { Button } from '../../components/Button/Button.js';
import { BulkPriceDialog } from '../../components/BulkPriceDialog/BulkPriceDialog.js';
import type { BulkPriceProduct } from '../../components/BulkPriceDialog/bulkPriceForm.js';
import { subcategoryOptionsOf } from '../../../domain/category/subcategoryFilter.js';
import { CategoriesDialog } from '../../components/CategoriesDialog/CategoriesDialog.js';
import { DeleteProductDialog } from '../../components/DeleteProductDialog/DeleteProductDialog.js';
import {
  LabelSheet,
  type ProductLabel,
} from '../../components/LabelSheet/LabelSheet.js';
import { useLabelPrinting } from '../../components/LabelSheet/useLabelPrinting.js';
import { focusPageSearch } from '../../components/Navbar/pageSearch.js';
import { Pagination } from '../../components/Pagination/Pagination.js';
import { ProductModal } from '../../components/ProductModal/ProductModal.js';
import { SuppliersDialog } from '../../components/SuppliersDialog/SuppliersDialog.js';
import {
  StatusToast,
  type ToastMessage,
} from '../../components/StatusToast/StatusToast.js';
import { useBarcodeScanner } from '../../hooks/useBarcodeScanner.js';
import { PHONE_MEDIA_QUERY, useMediaQuery } from '../../hooks/useMediaQuery.js';
import { useRowSelection } from '../../hooks/useRowSelection.js';
import { useShortcuts } from '../../hooks/useShortcuts.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { ProductCardList } from './ProductCardList.js';
import { buildProductCsvRows } from './productCsv.js';
import {
  EMPTY_FILTERS,
  hasActiveFilters,
  isInPromotion,
  isLowStock,
  needsRestock,
  matchesProductFilters,
  type ProductFilters,
} from './productFilters.js';
import {
  buildProductListItems,
  type ProductListItem,
} from './productListItem.js';
import { ProductRow } from './ProductRow.js';
import { ProductsFilters } from './ProductsFilters.js';
import { ProductsHeader } from './ProductsHeader.js';
import styles from './ProductsPage.module.css';
import {
  ProductsShortcutsBar,
  type ShortcutAction,
} from './ProductsShortcutsBar.js';
import { ProductsSummaryCards } from './ProductsSummaryCards.js';
import { useProductDeletion } from './useProductDeletion.js';

const PAGE_SIZE = 6;
// Linhas da tabela: caixa, produto, código/EAN, categoria, estoque, custo,
// Pix/dinheiro, cartão, status e ações.
const COLUMN_COUNT = 10;
// Um EAN tem de 8 a 14 dígitos: só uma busca assim destaca o produto.
const BARCODE_SEARCH = /^\d{8,14}$/;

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

function toLabel({ product }: ProductListItem): ProductLabel {
  return {
    id: product.id,
    name: product.name,
    pixPrice: product.pixPrice,
    code: product.code,
    barcode: product.barcode,
  };
}

// O reajuste parte do preço normal: em promoção, o basePrice do backend é o
// promocional (#243).
function toBulkPriceProduct({ product }: ProductListItem): BulkPriceProduct {
  return {
    id: product.id,
    name: product.name,
    basePrice: regularPrices(product).basePrice,
    pixDiscountPercent: product.pixDiscountPercent,
  };
}

// "produtos-2026-10-05.csv", com a data de hoje no fuso de quem exporta.
function exportFileName(now: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `produtos-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.csv`;
}

function countProducts(count: number) {
  return count === 1 ? '1 produto' : `${count} produtos`;
}

export function ProductsPage() {
  const { products, loading, error, refetch } = useProducts();
  // Marca, promoção e estoque ainda vêm dos dados provisórios (#131),
  // sempre pelos hooks; nome, foto, categoria, preços, código, EAN e status
  // são os do backend.
  const { extrasById } = useProductExtras(products);
  const stock = useStock();
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);
  // Código que o cadastro abre já preenchido ("Cadastrar com este código").
  const [newProductBarcode, setNewProductBarcode] = useState<string>();
  // O último código lido que não é de nenhum produto: o aviso com
  // "Cadastrar com este código" fica enquanto a busca for ele.
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showCategories, setShowCategories] = useState(false);
  const [showSuppliers, setShowSuppliers] = useState(false);
  const [bulkPrice, setBulkPrice] = useState<{
    scope: 'selected' | 'filtered';
    products: BulkPriceProduct[];
  } | null>(null);
  const [filters, setFilters] = useState<ProductFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const newProductRef = useRef<HTMLButtonElement>(null);
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
  // A linha que o leitor de código de barras achou, para receber o foco
  // assim que aparecer na tabela.
  const rowToFocusRef = useRef<string | null>(null);
  // A última linha que teve foco, para o chip "[Espaço] Marcar".
  const lastFocusedRowRef = useRef<string | null>(null);
  const [feedback, setFeedback] = useState<ToastMessage | null>(null);
  // Estável: o aviso reinicia a contagem para sumir se ela mudar.
  const dismissFeedback = useCallback(() => setFeedback(null), []);
  const labelPrinting = useLabelPrinting();

  // O formulário, as confirmações e as ações em lote fecham ou terminam
  // sem mudar o lugar da tela; sem o aviso, não fica claro que deu certo.
  // Um aviso novo substitui o anterior.
  function notify(text: string, tone: ToastMessage['tone'] = 'success') {
    setFeedback((prev) => ({ id: (prev?.id ?? 0) + 1, text, tone }));
  }

  function handleProductChanged(text: string) {
    refetch();
    notify(text);
  }

  // O produto novo entra no topo da lista: a página volta para a primeira,
  // onde ele aparece junto com o aviso. O estoque é buscado de novo para o
  // produto novo ter o seu.
  function handleProductCreated() {
    setPage(1);
    stock.reload();
    handleProductChanged('Produto cadastrado');
  }

  // O produto em edição foi excluído (em outra aba ou por outra pessoa): a
  // lista recarrega sem ele. O foco vai para o título, porque o botão que
  // abriu o formulário sai da lista junto com o produto.
  function handleEditedProductGone() {
    refetch();
    titleRef.current?.focus();
  }

  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const deletion = useProductDeletion({
    onDeleted: () => handleProductChanged('Produto excluído'),
    focusAfterDeleteRef: titleRef,
  });

  const items = useMemo(
    () => buildProductListItems(products, extrasById, stock.itemsByProductId),
    [products, extrasById, stock.itemsByProductId],
  );

  // A categoria filtrada continua entre as opções mesmo quando nenhum
  // produto a tem mais (o último mudou de categoria ou saiu da lista). Fora
  // das opções, o campo mostraria "Todas as categorias" com a lista vazia.
  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          [...products.map((p) => p.category), filters.category].filter(
            Boolean,
          ),
        ),
      ).sort(),
    [products, filters.category],
  );
  const subcategories = useMemo(
    () => subcategoryOptionsOf(products, filters.category),
    [products, filters.category],
  );

  // Some ao mudar a busca ou quando o código passa a ser de um produto (o
  // que acabou de ser cadastrado com ele).
  const pendingCode =
    unknownCode &&
    filters.search === unknownCode &&
    !items.some((item) => item.product.barcode === unknownCode)
      ? unknownCode
      : null;

  const filtered = useMemo(
    () => items.filter((item) => matchesProductFilters(item, filters)),
    [items, filters],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  // A lista encolhe quando um produto editado sai do filtro ou da lista: a
  // página guardada acompanha a última que sobrou, para "Anterior" e um novo
  // crescimento da lista não partirem de uma página que não existe mais.
  if (page > totalPages) setPage(totalPages);
  const currentPage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () =>
      filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filtered, currentPage],
  );
  const pageIds = useMemo(
    () => pageItems.map((item) => item.product.id),
    [pageItems],
  );
  const filteredIds = useMemo(
    () => filtered.map((item) => item.product.id),
    [filtered],
  );
  // A marcação vale para as linhas da lista filtrada: uma linha marcada que
  // o filtro escondeu não entra no reajuste nem nas etiquetas.
  const selection = useRowSelection(pageIds, filteredIds);
  const selectedItems = filtered.filter((item) =>
    selection.isSelected(item.product.id),
  );

  const promotionItems = items.filter(isInPromotion);
  const lowStockItems = items.filter(isLowStock);
  const restockItems = items.filter(needsRestock);

  // O produto do EAN buscado (lido pelo leitor ou digitado) fica destacado.
  const searchedCode = filters.search.trim();
  const highlightedId = BARCODE_SEARCH.test(searchedCode)
    ? (filtered.find((item) => item.product.barcode === searchedCode)?.product
        .id ?? null)
    : null;

  // No celular, os produtos aparecem em cartões. Com eles na tela, a tabela
  // só fica escondida: é ela que mostra os avisos de carregando, erro e lista
  // vazia, no celular e no computador.
  const showCards = isPhone && !loading && !error && pageItems.length > 0;

  // A linha achada pelo leitor recebe o foco quando aparece: o Espaço já
  // a marca.
  useEffect(() => {
    const productId = rowToFocusRef.current;
    if (!productId) return;
    const row = rowRefs.current.get(productId);
    if (!row) return;
    rowToFocusRef.current = null;
    row.focus();
  });

  // Todo filtro volta para a página 1.
  function updateFilters(changes: Partial<ProductFilters>) {
    setFilters((prev) => ({ ...prev, ...changes }));
    setPage(1);
  }

  // O botão de limpar fica desabilitado depois do clique: o foco vai para a
  // busca, em vez de se perder.
  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setPage(1);
    searchRef.current?.focus();
  }

  function showOnly(changes: Partial<ProductFilters>) {
    setFilters({ ...EMPTY_FILTERS, ...changes });
    setPage(1);
  }

  // O F6 leva o foco ao botão antes de abrir: ao fechar, o formulário
  // devolve o foco para ele, e não para onde a pessoa estava na página.
  // Com um código, o cadastro abre com ele no campo de código de barras.
  function openNewProduct(barcode?: string) {
    newProductRef.current?.focus();
    setNewProductBarcode(barcode);
    setShowModal(true);
  }

  // O F6, com o aviso de código não cadastrado na tela, cadastra com ele,
  // como no Figma ("Cadastrar produto no ERP [F6]").
  function openNewProductFromShortcut() {
    openNewProduct(pendingCode ?? undefined);
  }

  // "Abrir produto" do aviso de código repetido no formulário: fecha o
  // formulário aberto e abre a edição do produto dono do código. O foco vai
  // antes para o título, para onde volta quando a edição fechar: o botão
  // que abriu o primeiro formulário pode nem estar na página.
  function openProductFromForm(target: Product) {
    titleRef.current?.focus();
    setShowModal(false);
    setEditingProduct(target);
  }

  function printSelectedLabels() {
    if (selectedItems.length === 0) {
      notify('Marque os produtos na lista para imprimir as etiquetas.', 'info');
      return;
    }
    labelPrinting.print(selectedItems.map(toLabel));
  }

  function toggleRow(productId: string) {
    selection.toggle(productId);
  }

  // "[Espaço] Marcar" clicado: marca a última linha que teve foco (ou a do
  // leitor) e devolve o foco a ela, para o Espaço continuar marcando.
  function markCurrentRow() {
    const productId = lastFocusedRowRef.current ?? highlightedId;
    const row = productId ? rowRefs.current.get(productId) : undefined;
    if (!productId || !row) {
      notify(
        'Clique numa linha da lista e aperte Espaço para marcá-la.',
        'info',
      );
      return;
    }
    selection.toggle(productId);
    row.focus();
  }

  function handleRowFocusChange(productId: string | null) {
    setFocusedRowId(productId);
    if (productId) lastFocusedRowRef.current = productId;
  }

  // O leitor "digita" o EAN e um Enter: a busca passa a ser o código, os
  // outros filtros saem (o produto pode estar escondido por eles) e a linha
  // dele recebe o foco. Um código válido que não é de nenhum produto ganha o
  // aviso com "Cadastrar com este código"; uma leitura falha só pede outra.
  function handleScan(code: string) {
    showOnly({ search: code });
    const match = items.find((item) => item.product.barcode === code);
    if (match) {
      setUnknownCode(null);
      rowToFocusRef.current = match.product.id;
    } else if (isValidGtin(code)) {
      setUnknownCode(code);
    } else {
      setUnknownCode(null);
      notify(`Código ${code} não reconhecido. Leia de novo.`, 'info');
    }
  }

  function exportSpreadsheet() {
    if (filtered.length === 0) {
      notify('Nenhum produto na lista para exportar.', 'info');
      return;
    }
    downloadCsv(exportFileName(new Date()), buildProductCsvRows(filtered));
    notify(`Planilha exportada: ${countProducts(filtered.length)}`);
  }

  // O reajuste vale para as linhas marcadas ou, sem nenhuma marcada, para
  // toda a lista filtrada. A lista é guardada ao abrir: ela não muda
  // enquanto o diálogo está na tela.
  function openBulkPrice() {
    const marked = selectedItems.length > 0;
    setBulkPrice({
      scope: marked ? 'selected' : 'filtered',
      products: (marked ? selectedItems : filtered).map(toBulkPriceProduct),
    });
  }

  function handlePricesSaved(savedCount: number, complete: boolean) {
    refetch();
    if (!complete) return;
    setBulkPrice(null);
    notify(`Preços atualizados: ${countProducts(savedCount)}`);
  }

  const shortcuts: ShortcutAction[] = [
    { key: 'F2', ariaKey: 'F2', label: 'Busca', onClick: focusPageSearch },
    {
      key: 'F6',
      ariaKey: 'F6',
      label: 'Novo Item',
      onClick: openNewProductFromShortcut,
    },
    {
      key: 'F7',
      ariaKey: 'F7',
      label: 'Planilha',
      onClick: exportSpreadsheet,
    },
    {
      key: 'F8',
      ariaKey: 'F8',
      label: 'Imprimir Etiquetas',
      onClick: printSelectedLabels,
    },
    {
      key: 'Espaço',
      ariaKey: 'Space',
      label: 'Marcar',
      onClick: markCurrentRow,
      subtle: true,
    },
  ];

  // O F2 é da moldura (topo), que leva o foco à busca marcada com
  // data-page-search. O Espaço só é da página com uma linha em foco: fora
  // dela, ele continua rolando a tela.
  useShortcuts({
    F6: openNewProductFromShortcut,
    F7: exportSpreadsheet,
    F8: printSelectedLabels,
    ...(focusedRowId ? { Space: () => toggleRow(focusedRowId) } : {}),
  });
  useBarcodeScanner({ onScan: handleScan });

  const filtering = hasActiveFilters(filters);

  return (
    <div className={styles.page}>
      <ProductsHeader
        titleRef={titleRef}
        totalCount={products.length}
        promotionCount={promotionItems.length}
        lowStockCount={lowStockItems.length}
        onBulkPrice={openBulkPrice}
        bulkPriceDisabled={filtered.length === 0}
        onExport={exportSpreadsheet}
        onNewCategory={() => setShowCategories(true)}
        onSuppliers={() => setShowSuppliers(true)}
        newProductRef={newProductRef}
        onNewProduct={() => openNewProduct()}
      />

      <ProductsSummaryCards
        promotionNames={promotionItems.map((item) => item.product.name)}
        lowStockNames={restockItems.map((item) => item.product.name)}
        onShowPromotions={() => showOnly({ status: 'promocao' })}
        onShowLowStock={() =>
          navigate(ROUTE_PATHS.stock, { state: { situation: 'critical' } })
        }
      />

      <ProductsFilters
        filters={filters}
        categories={categories}
        subcategories={subcategories}
        searchRef={searchRef}
        onChange={updateFilters}
        onClear={clearFilters}
        canClear={filtering}
      />

      {/* Aviso não bloqueante do Figma ("Código ... não cadastrado no
          sistema"): a lista continua usável, e o cadastro abre já com o
          código. O alerta anuncia a leitura ao leitor de tela. */}
      {pendingCode && (
        <div className={styles.unknownCode} role="alert">
          <p className={styles.unknownCodeText}>
            Código <strong>{pendingCode}</strong> não cadastrado.
          </p>
          <div className={styles.unknownCodeActions}>
            <Button
              variant="primary"
              shortcut="F6"
              onClick={() => openNewProduct(pendingCode)}
            >
              Cadastrar com este código
            </Button>
            <button
              type="button"
              className={styles.unknownCodeDismiss}
              aria-label="Fechar aviso"
              onClick={() => setUnknownCode(null)}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <div className={styles.tableWrapper}>
        {showCards && (
          <ProductCardList
            items={pageItems}
            onEdit={setEditingProduct}
            onDelete={deletion.open}
          />
        )}
        <table className={styles.table} hidden={showCards}>
          <thead>
            <tr>
              <th className={styles.checkboxCell}>
                {/* O traço (indeterminate) aparece com só parte da página
                    marcada. */}
                <input
                  ref={(input) => {
                    if (input)
                      input.indeterminate = selection.pageState === 'some';
                  }}
                  type="checkbox"
                  className={styles.checkbox}
                  aria-label="Selecionar todos os produtos da página"
                  checked={selection.pageState === 'all'}
                  disabled={pageItems.length === 0}
                  onChange={selection.togglePage}
                />
              </th>
              <th>Produto &amp; Marca</th>
              <th>Código / EAN</th>
              <th>Categoria</th>
              <th className={styles.center}>Estoque</th>
              <th className={styles.end}>P. Custo</th>
              <th className={styles.end}>Pix/Dinheiro</th>
              <th className={styles.end}>Cartão</th>
              <th className={styles.center}>Status</th>
              <th className={styles.end}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr className={styles.stateRow}>
                <td colSpan={COLUMN_COUNT}>
                  <div className={styles.emptyIcon}>
                    <IconBox />
                  </div>
                  Carregando produtos...
                </td>
              </tr>
            )}
            {!loading && error && (
              <tr className={styles.stateRow}>
                <td colSpan={COLUMN_COUNT} className={styles.errorText}>
                  {error}
                </td>
              </tr>
            )}
            {!loading && !error && pageItems.length === 0 && (
              <tr className={styles.stateRow}>
                <td colSpan={COLUMN_COUNT}>
                  <div className={styles.emptyIcon}>
                    <IconBox />
                  </div>
                  {filtering
                    ? 'Nenhum produto encontrado para os filtros aplicados.'
                    : 'Nenhum produto cadastrado ainda. Clique em "Novo Produto" para começar.'}
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              pageItems.map((item) => {
                const productId = item.product.id;
                return (
                  <ProductRow
                    key={productId}
                    item={item}
                    selected={selection.isSelected(productId)}
                    highlighted={productId === highlightedId}
                    rowRef={(row) => {
                      if (row) rowRefs.current.set(productId, row);
                      else rowRefs.current.delete(productId);
                    }}
                    onToggleSelected={toggleRow}
                    onRowFocusChange={handleRowFocusChange}
                    onPrintLabel={(row) => labelPrinting.print([toLabel(row)])}
                    onEdit={setEditingProduct}
                    onDelete={deletion.open}
                  />
                );
              })}
          </tbody>
        </table>

        <div className={styles.tableFooter}>
          {/* O Figma também diz "Preços sincronizam em tempo real no PDV":
              o aviso saiu porque é do caixa, e essa sincronização não existe. */}
          <p className={styles.footerInfo}>
            {filtered.length > 0 && (
              <>
                Exibindo {(currentPage - 1) * PAGE_SIZE + 1} a{' '}
                {Math.min(currentPage * PAGE_SIZE, filtered.length)} de{' '}
                {filtered.length} produtos
              </>
            )}
          </p>
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </div>
      </div>

      <ProductsShortcutsBar shortcuts={shortcuts} />

      {showModal && (
        <ProductModal
          initialBarcode={newProductBarcode}
          existingProducts={products}
          onClose={() => setShowModal(false)}
          onSuccess={handleProductCreated}
          onOpenProduct={openProductFromForm}
        />
      )}
      {/* A key remonta o formulário quando outro produto é aberto: os campos
          começam com os dados dele, e não com os do produto anterior. */}
      {editingProduct && (
        <ProductModal
          key={editingProduct.id}
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSuccess={() => {
            // O estoque mínimo muda na edição, e o filtro e o selo de estoque
            // dependem dele.
            stock.reload();
            handleProductChanged('Produto atualizado');
          }}
          onProductGone={handleEditedProductGone}
          onPhotosChange={refetch}
          onPromotionChange={refetch}
          existingProducts={products}
          onOpenProduct={openProductFromForm}
        />
      )}

      {deletion.productToDelete && (
        <DeleteProductDialog
          product={deletion.productToDelete}
          onCancel={deletion.cancel}
          onDeleted={deletion.finish}
        />
      )}

      {showCategories && (
        <CategoriesDialog onClose={() => setShowCategories(false)} />
      )}

      {/* Um fornecedor renomeado muda o nome que os produtos mostram. */}
      {showSuppliers && (
        <SuppliersDialog
          onClose={() => {
            setShowSuppliers(false);
            refetch();
          }}
        />
      )}

      {bulkPrice && (
        <BulkPriceDialog
          products={bulkPrice.products}
          scope={bulkPrice.scope}
          onClose={() => setBulkPrice(null)}
          onSaved={handlePricesSaved}
        />
      )}

      {labelPrinting.labels && <LabelSheet labels={labelPrinting.labels} />}

      <StatusToast message={feedback} onDismiss={dismissFeedback} />
    </div>
  );
}
