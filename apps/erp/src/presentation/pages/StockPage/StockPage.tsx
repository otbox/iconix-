import { useCallback, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation } from 'react-router';
import { useProducts } from '../../../application/product/useProducts.js';
import { useStock } from '../../../application/stock/useStock.js';
import { subcategoryOptionsOf } from '../../../domain/category/subcategoryFilter.js';
import { useStockEntry } from '../../../application/stock/useStockEntry.js';
import type { Product } from '../../../domain/product/product.types.js';
import { downloadCsv } from '../../../infrastructure/browser/downloadCsv.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { Button } from '../../components/Button/Button.js';
import {
  PageSizeSelect,
  Pagination,
} from '../../components/Pagination/Pagination.js';
import { ProductModal } from '../../components/ProductModal/ProductModal.js';
import {
  StatusToast,
  type ToastMessage,
} from '../../components/StatusToast/StatusToast.js';
import { StockMovementPanel } from '../../components/StockMovementPanel/StockMovementPanel.js';
import { getTodayKey } from '../../components/StockMovementPanel/stockMovementForm.js';
import { useBarcodeScanner } from '../../hooks/useBarcodeScanner.js';
import { PHONE_MEDIA_QUERY, useMediaQuery } from '../../hooks/useMediaQuery.js';
import { useRowSelection } from '../../hooks/useRowSelection.js';
import { useShortcuts } from '../../hooks/useShortcuts.js';
import { MinStockDialog } from './MinStockDialog.js';
import {
  productMovementRequest,
  type MovementPanelRequest,
  newMovementRequest,
  restockRequest,
} from './movementRequest.js';
import { StockCardList } from './StockCardList.js';
import { StockEntryMode } from './StockEntryMode.js';
import { buildStockCsv, getStockCsvFileName } from './stockCsv.js';
import { StockFilters } from './StockFilters.js';
import {
  IconBarcode,
  IconChevronRight,
  IconHistory,
  IconPlusCircle,
} from './StockIcons.js';
import { StockKpiCards } from './StockKpiCards.js';
import { formatDayAndTime, pluralize } from './stockLabels.js';
import { StockMovementsDialog } from './StockMovementsDialog.js';
import styles from './StockPage.module.css';
import { StockPrintSheet } from './StockPrintSheet.js';
import {
  buildStockRows,
  filterStockRows,
  hasActiveFilters,
  NO_FILTERS,
  type StockFilters as Filters,
  type StockRow,
  type StockRowActions,
} from './stockRows.js';
import { type StockShortcut, StockShortcutsBar } from './StockShortcutsBar.js';
import { StockTable } from './StockTable.js';

/** "Itens por pág" do rodapé; 6 é o do Figma ("Exibindo 1 a 6"). */
const PAGE_SIZES = [6, 15, 30] as const;

export function StockPage() {
  const {
    products,
    loading: productsLoading,
    error: productsError,
    refetch: refetchProducts,
  } = useProducts();
  const stock = useStock();

  // A tela de Produtos manda o "Repor estoque" com a Situação Crítico no
  // state da rota; sem ele, a lista abre com todos os produtos.
  const location = useLocation();
  const [filters, setFilters] = useState<Filters>(() => ({
    ...NO_FILTERS,
    situation: (location.state as Partial<Filters> | null)?.situation ?? 'all',
  }));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  // Lista de movimentações aberta: de um produto ("Ver movimentações") ou
  // de todos (null: botão "Movimentações" e F7).
  const [movementsOf, setMovementsOf] = useState<{
    productId: string | null;
  } | null>(null);
  // Pedido com que o painel Nova Entrada & Movimentação está aberto (null:
  // fechado).
  const [movementRequest, setMovementRequest] =
    useState<MovementPanelRequest | null>(null);
  // Produto com o diálogo "Alterar mínimo" aberto (null: fechado).
  const [minStockOf, setMinStockOf] = useState<string | null>(null);
  const [printRows, setPrintRows] = useState<StockRow[] | null>(null);
  const [notice, setNotice] = useState<ToastMessage | null>(null);
  // "Modo entrada" (#300): a leitura do leitor soma na lista da entrada.
  const [entryMode, setEntryMode] = useState(false);
  const [today] = useState(() => getTodayKey());
  const entry = useStockEntry(today);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  // A última linha da tabela que teve foco, para o chip "Espaço Selecionar".
  const lastFocusedRowRef = useRef<string | null>(null);
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);

  // "Hoje" e "Ontem" da Última entrada são contados a partir de agora.
  const now = new Date();
  const loading = productsLoading || stock.loading;
  const error = productsError ?? stock.error;

  const rows = useMemo(
    () => buildStockRows(products, stock.itemsByProductId),
    [products, stock.itemsByProductId],
  );
  const rowsById = useMemo(
    () => new Map(rows.map((row) => [row.product.id, row])),
    [rows],
  );
  const criticalRows = useMemo(
    () => rows.filter((row) => row.situation === 'critical'),
    [rows],
  );
  // A categoria filtrada continua entre as opções mesmo sem produto nela
  // (o último mudou de categoria): fora das opções, o select mostraria
  // "Todas" com a lista vazia.
  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          [...rows.map((row) => row.product.category), filters.category].filter(
            Boolean,
          ),
        ),
      ).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [rows, filters.category],
  );
  const subcategories = useMemo(
    () =>
      subcategoryOptionsOf(
        rows.map((row) => row.product),
        filters.category,
      ),
    [rows, filters.category],
  );
  const filtered = useMemo(
    () => filterStockRows(rows, filters),
    [rows, filters],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  // A lista encolhe quando um filtro ou a recarga tira linhas: a página
  // guardada acompanha a última que sobrou.
  if (page > totalPages) setPage(totalPages);
  const currentPage = Math.min(page, totalPages);
  const pageRows = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize],
  );
  const pageIds = useMemo(
    () => pageRows.map((row) => row.product.id),
    [pageRows],
  );
  const allIds = useMemo(() => rows.map((row) => row.product.id), [rows]);
  // A marcação continua ao filtrar e ao trocar de página: as linhas marcadas
  // e escondidas pelo filtro também vão para Imprimir e Exportar.
  const selection = useRowSelection(pageIds, allIds);
  const outputRows = useMemo(() => {
    if (selection.count === 0) return filtered;
    const selected = new Set(selection.selectedIds);
    return rows.filter((row) => selected.has(row.product.id));
  }, [selection.count, selection.selectedIds, filtered, rows]);

  const dismissNotice = useCallback(() => setNotice(null), []);
  function showNotice(text: string) {
    setNotice((prev) => ({ id: (prev?.id ?? 0) + 1, text }));
  }

  // ── Ponto de ligação com o painel Nova Entrada & Movimentação (#134) ──
  // Todos os botões e teclas que registram movimentação (Nova Entrada /
  // Ajuste e F6, Repor e Movimentar) chamam esta função
  // com o pedido montado em movementRequest.ts (aba, operação, produto e
  // quantidade). O painel grava pelo `stock.registerMovement` desta página,
  // então a linha e os cards mudam na hora; ele guarda o botão em foco ao
  // abrir para devolver o foco a ele.
  function openMovementPanel(request: MovementPanelRequest) {
    setMovementRequest(request);
  }

  const actions: StockRowActions = {
    onRestock: (row) => openMovementPanel(restockRequest(row.stock)),
    onMove: (row) => openMovementPanel(productMovementRequest(row.product.id)),
    onEdit: (row) => setEditingProduct(row.product),
    onShowMovements: (row) => setMovementsOf({ productId: row.product.id }),
    onChangeMinStock: (row) => setMinStockOf(row.product.id),
  };

  // Todo filtro volta para a página 1, como a busca de Produtos.
  function updateFilters(changes: Partial<Filters>) {
    setFilters((prev) => ({ ...prev, ...changes }));
    setPage(1);
  }

  function filterCritical() {
    updateFilters({ situation: 'critical' });
  }

  // Recarregar busca produtos e estoque de novo e limpa os filtros. A
  // marcação fica: ela não é filtro, e as linhas que sumirem saem dela
  // sozinhas.
  function refresh() {
    setFilters(NO_FILTERS);
    setPage(1);
    refetchProducts();
    stock.reload();
  }

  // "Espaço Selecionar": marca a linha em foco. Com um produto só na tela
  // (depois de ler o EAN dele), marca esse, sem precisar levar o foco.
  function toggleFocusedRow() {
    const focusedRow = document.activeElement?.closest('[data-stock-row]');
    const productId =
      focusedRow?.getAttribute('data-stock-row') ??
      (pageRows.length === 1 ? pageRows[0].product.id : null);
    if (productId) selection.toggle(productId);
  }

  // "[Espaço] Selecionar" clicado na barra: o foco foi para o chip, então
  // vale a última linha que teve foco (ou o único produto na tela). Depois,
  // o foco volta à linha, para o Espaço continuar marcando.
  function toggleLastFocusedRow() {
    const lastId = lastFocusedRowRef.current;
    const productId =
      lastId && pageRows.some((row) => row.product.id === lastId)
        ? lastId
        : pageRows.length === 1
          ? pageRows[0].product.id
          : null;
    if (!productId) {
      setNotice((prev) => ({
        id: (prev?.id ?? 0) + 1,
        text: 'Clique numa linha da lista e aperte Espaço para selecioná-la.',
        tone: 'info',
      }));
      return;
    }
    selection.toggle(productId);
    document
      .querySelector<HTMLElement>(`[data-stock-row="${CSS.escape(productId)}"]`)
      ?.focus();
  }

  // "L Leitor": deixa a busca pronta para o leitor de código de barras, com
  // o texto anterior selecionado para a leitura nova substituí-lo.
  function focusReader() {
    searchRef.current?.focus();
    searchRef.current?.select();
  }

  // Os chips da barra "Atalhos:" fazem o mesmo que as teclas (#259). O F2 é
  // da moldura, que leva o foco à busca; o chip faz o mesmo aqui.
  const shortcuts: StockShortcut[] = [
    {
      key: 'F2',
      ariaKey: 'F2',
      label: 'Buscar',
      onClick: () => searchRef.current?.focus(),
    },
    {
      key: 'F6',
      ariaKey: 'F6',
      label: 'Nova Entrada',
      onClick: () => openMovementPanel(newMovementRequest()),
    },
    {
      key: 'F7',
      ariaKey: 'F7',
      label: 'Movimentações',
      onClick: () => setMovementsOf({ productId: null }),
    },
    {
      key: 'Espaço',
      ariaKey: 'Space',
      label: 'Selecionar',
      onClick: toggleLastFocusedRow,
    },
    { key: 'L', ariaKey: 'L', label: 'Leitor', onClick: focusReader },
  ];

  // A folha entra na página antes de abrir a janela de impressão e sai
  // quando ela fecha (afterprint). Esperar o evento, e não a volta do
  // print(), cobre os navegadores em que o print() não segura o script.
  function handlePrint() {
    flushSync(() => setPrintRows(outputRows));
    window.addEventListener('afterprint', () => setPrintRows(null), {
      once: true,
    });
    window.print();
  }

  function handleExport() {
    downloadCsv(getStockCsvFileName(new Date()), buildStockCsv(outputRows));
  }

  useShortcuts({
    F6: () => openMovementPanel(newMovementRequest()),
    F7: () => setMovementsOf({ productId: null }),
    Space: toggleFocusedRow,
    l: focusReader,
    L: focusReader,
  });

  // Leitura do leitor fora de um campo: o código vai para a busca. No Modo
  // entrada (#300), a leitura é da entrada; ao sair, volta para cá.
  useBarcodeScanner({
    onScan: (code) => updateFilters({ search: code }),
    enabled: !entryMode,
  });
  // Com outro diálogo da página aberto, a leitura não vai para a entrada.
  const pageDialogOpen =
    editingProduct !== null ||
    movementsOf !== null ||
    movementRequest !== null ||
    minStockOf !== null;

  // No celular os produtos viram cartões; a tabela continua mostrando os
  // avisos de carregando, erro e lista vazia.
  const showCards = isPhone && !loading && !error && pageRows.length > 0;
  const statsReady = !loading && !error && stock.summary !== null;
  const showCount = !loading && !error && filtered.length > 0;
  const firstShown = (currentPage - 1) * pageSize + 1;
  const lastShown = Math.min(currentPage * pageSize, filtered.length);
  const lastCountAt = stock.summary?.lastCountAt;
  const minStockRow =
    minStockOf !== null ? (rowsById.get(minStockOf) ?? null) : null;
  const movementsRow =
    movementsOf?.productId != null
      ? (rowsById.get(movementsOf.productId) ?? null)
      : null;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <div className={styles.breadcrumbRow}>
            <nav aria-label="Trilha">
              <ol className={styles.breadcrumb}>
                <li>
                  <Link to={ROUTE_PATHS.products} className={styles.crumbLink}>
                    Catálogo
                  </Link>
                </li>
                <li className={styles.crumbCurrent}>
                  <span className={styles.crumbSep} aria-hidden="true">
                    <IconChevronRight />
                  </span>
                  <span aria-current="page">Gestão de Estoque</span>
                </li>
              </ol>
            </nav>
          </div>
          <h1 ref={titleRef} className={styles.title} tabIndex={-1}>
            Gestão &amp; Movimentação de{' '}
            {/* A última palavra e o ponto não se separam quando o título
                quebra linha no celular. */}
            <span className={styles.noWrap}>
              Estoque
              <span className={styles.titleDot} aria-hidden="true" />
            </span>
          </h1>
          <p className={styles.stats}>
            {statsReady ? (
              <>
                <span>
                  {pluralize(rows.length, 'monitorado', 'monitorados')}
                </span>
                <span className={styles.statSep} aria-hidden="true">
                  •
                </span>
                <button
                  type="button"
                  className={
                    criticalRows.length > 0
                      ? styles.criticalLink
                      : `${styles.criticalLink} ${styles.criticalNone}`
                  }
                  onClick={filterCritical}
                >
                  {pluralize(criticalRows.length, 'crítico', 'críticos')}
                  <span className="visually-hidden">, mostrar só eles</span>
                </button>
                <span className={styles.statSep} aria-hidden="true">
                  •
                </span>
                <span>
                  Última contagem:{' '}
                  {lastCountAt ? formatDayAndTime(lastCountAt, now) : '—'}
                </span>
              </>
            ) : (
              <span>&nbsp;</span>
            )}
          </p>
        </div>

        <div className={styles.headerActions}>
          {!entryMode && (
            <Button
              variant="outline"
              icon={<IconBarcode />}
              onClick={() => setEntryMode(true)}
            >
              Modo entrada
            </Button>
          )}
          <Button
            variant="outline"
            icon={<IconHistory />}
            shortcut="F7"
            onClick={() => setMovementsOf({ productId: null })}
          >
            Movimentações
          </Button>
          <Button
            variant="primary"
            icon={<IconPlusCircle size={18} />}
            shortcut="F6"
            className={styles.newEntry}
            onClick={() => openMovementPanel(newMovementRequest())}
          >
            Nova Entrada / Ajuste
          </Button>
        </div>
      </header>

      {entryMode && (
        <StockEntryMode
          entry={entry}
          scannerEnabled={!pageDialogOpen}
          existingProducts={products}
          onProductCreated={refetchProducts}
          onExit={() => {
            setEntryMode(false);
            titleRef.current?.focus();
          }}
          onSaved={(message) => {
            stock.reload();
            showNotice(message);
          }}
        />
      )}

      <StockKpiCards
        criticalNames={criticalRows.map((row) => row.product.name)}
        summary={statsReady ? stock.summary : null}
        now={now}
        onFilterCritical={filterCritical}
      />

      <StockFilters
        filters={filters}
        onChange={updateFilters}
        categories={categories}
        subcategories={subcategories}
        locations={stock.locations}
        criticalCount={criticalRows.length}
        onRefresh={refresh}
        searchRef={searchRef}
      />

      <div
        className={styles.tableCard}
        onFocus={(e) => {
          const rowId = (e.target as HTMLElement)
            .closest('[data-stock-row]')
            ?.getAttribute('data-stock-row');
          if (rowId) lastFocusedRowRef.current = rowId;
        }}
      >
        {showCards && <StockCardList rows={pageRows} actions={actions} />}
        <StockTable
          rows={pageRows}
          hidden={showCards}
          loading={loading}
          error={error}
          emptyMessage={
            hasActiveFilters(filters)
              ? 'Nenhum produto encontrado para os filtros aplicados.'
              : 'Nenhum produto com estoque ainda. Cadastre produtos em Produtos & Preços.'
          }
          isSelected={selection.isSelected}
          onToggle={selection.toggle}
          onTogglePage={selection.togglePage}
          pageState={selection.pageState}
          actions={actions}
          now={now}
        />

        <div className={styles.tableFooter}>
          <div className={styles.footerInfo}>
            {/* Região de status: quem usa leitor de tela ouve quantos
                produtos sobraram a cada filtro. */}
            <span role="status">
              {showCount &&
                `Exibindo ${firstShown} a ${lastShown} de ${filtered.length}`}
            </span>
            {showCount && (
              <span className={styles.statSep} aria-hidden="true">
                •
              </span>
            )}
            <PageSizeSelect
              value={pageSize}
              options={PAGE_SIZES}
              onChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </div>
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={setPage}
            controls="arrows"
            label="Páginas do estoque"
          />
        </div>
      </div>

      <StockShortcutsBar
        shortcuts={shortcuts}
        selectedCount={selection.count}
        canOutput={!loading && !error && outputRows.length > 0}
        onPrint={handlePrint}
        onExport={handleExport}
      />

      {/* A key remonta o formulário quando outro produto é aberto. */}
      {editingProduct && (
        <ProductModal
          key={editingProduct.id}
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSuccess={() => {
            refetchProducts();
            showNotice('Produto atualizado');
          }}
          onProductGone={() => {
            refetchProducts();
            titleRef.current?.focus();
          }}
          existingProducts={products}
          // "Abrir produto" do aviso de código repetido: a edição passa
          // para o dono do código, com o foco guardado no título.
          onOpenProduct={(owner) => {
            titleRef.current?.focus();
            setEditingProduct(owner);
          }}
        />
      )}

      {movementsOf && (
        <StockMovementsDialog
          row={movementsRow}
          rowsById={rowsById}
          now={now}
          onClose={() => setMovementsOf(null)}
          fallbackFocusRef={titleRef}
        />
      )}

      {/* Salvo pelo estoque da página: linha, selo, chip "Críticos" e card
          "Reposição urgente" mudam sem recarregar. A key reabre o campo com
          o valor do produto escolhido. */}
      {minStockRow && (
        <MinStockDialog
          key={minStockRow.product.id}
          row={minStockRow}
          saving={stock.savingMinStock}
          onSave={stock.updateMinStock}
          onClose={() => setMinStockOf(null)}
          onSaved={(item) => {
            // Com o filtro Críticos, a linha pode sair da lista junto com o
            // ⋮ que abriu o diálogo: aí o foco vai para o título.
            flushSync(() => setMinStockOf(null));
            if (document.activeElement === document.body) {
              titleRef.current?.focus();
            }
            showNotice(
              `Mínimo de ${minStockRow.product.name} alterado para ${item.minStock} ${item.unit}`,
            );
          }}
        />
      )}

      {/* Fica montado mesmo fechado: a etiqueta do produto é impressa depois
          que o painel fecha. */}
      <StockMovementPanel
        open={movementRequest !== null}
        initialOperation={movementRequest?.operation}
        initialProductId={movementRequest?.productId}
        initialQuantity={movementRequest?.quantity}
        stock={stock}
        onClose={() => setMovementRequest(null)}
        onSaved={(saved) => showNotice(saved.message)}
        fallbackFocusRef={titleRef}
      />

      {printRows && <StockPrintSheet rows={printRows} now={now} />}

      <StatusToast message={notice} onDismiss={dismissNotice} />
    </div>
  );
}
