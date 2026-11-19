import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useProducts } from '../../../application/product/useProducts.js';
import { useSalesHistory } from '../../../application/sale/useSalesHistory.js';
import type { SalesFilters as Filters } from '../../../domain/sale/sale.types.js';
import {
  detectPreset,
  formatDateKey,
  parseSalesFilters,
  presetPeriod,
  SALES_SEARCH_KEYS,
  salesFiltersToSearch,
} from '../../../domain/sale/salesFilters.js';
import { SALES_PAGE_SIZE } from '../../../infrastructure/api/salesApi.js';
import { Button } from '../../components/Button/Button.js';
import { Pagination } from '../../components/Pagination/Pagination.js';
import { PHONE_MEDIA_QUERY, useMediaQuery } from '../../hooks/useMediaQuery.js';
import { SaleDetailPanel } from './SaleDetailPanel.js';
import { SalesFilters } from './SalesFilters.js';
import styles from './SalesHistoryPage.module.css';
import { formatSalesCount } from './salesFormat.js';
import { IconInfo, IconReceipt, IconRetry } from './SalesIcons.js';
import { SalesCardList, SalesSkeleton, SalesTable } from './SalesList.js';
import { TopProductsCard } from './TopProductsCard.js';

// Histórico de Vendas (US-13): as vendas que o PDV enviou, por período, com
// os mais vendidos e o detalhe de cada venda. Os filtros ficam no endereço,
// para o link abrir a mesma consulta.
export function SalesHistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // "Hoje" é fixado ao abrir a tela: os atalhos não mudam no meio do uso.
  const [now] = useState(() => new Date());
  const filters = useMemo(
    () => parseSalesFilters(searchParams, now),
    [searchParams, now],
  );
  const openSaleId = searchParams.get(SALES_SEARCH_KEYS.sale);
  const preset = detectPreset(filters, now);
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const { data, loading, error, reload } = useSalesHistory(filters);
  const { products } = useProducts();
  // Muda ao limpar os filtros, para o campo de datas sair da tela.
  const [filtersKey, setFiltersKey] = useState(0);

  const productOptions = useMemo(
    () =>
      products
        .map(({ id, name }) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [products],
  );

  const applyFilters = useCallback(
    (next: Filters, saleId: string | null = null) => {
      const params = salesFiltersToSearch(next, now);
      if (saleId) params.set(SALES_SEARCH_KEYS.sale, saleId);
      setSearchParams(params);
    },
    [now, setSearchParams],
  );

  // Trocar período ou produto volta para a página 1 e fecha o detalhe.
  const changeFilters = (changes: Partial<Filters>) =>
    applyFilters({ ...filters, page: 1, ...changes });

  const clearFilters = () => {
    setFiltersKey((key) => key + 1);
    changeFilters({ ...presetPeriod('today', now), productId: null });
  };

  const openSale = (id: string) => applyFilters(filters, id);
  const closeSale = useCallback(
    () => applyFilters(filters),
    [applyFilters, filters],
  );

  const page = data?.page;
  const totalPages = page ? Math.ceil(page.totalCount / SALES_PAGE_SIZE) : 0;
  const hasSales = !!page && page.items.length > 0;
  const isDefault = preset === 'today' && filters.productId === null;
  const showDay = filters.from !== filters.to;
  const periodLabel =
    filters.from === filters.to
      ? formatDateKey(filters.from)
      : `${formatDateKey(filters.from)} a ${formatDateKey(filters.to)}`;

  return (
    <div className={styles.page}>
      <div className={styles.main}>
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>Painel gerencial</p>
            <h1 className={styles.title}>Histórico de Vendas</h1>
            <p className={styles.subtitle}>
              {periodLabel}
              {page && (
                <>
                  <span aria-hidden="true"> • </span>
                  {formatSalesCount(page.totalCount)} no período
                </>
              )}
            </p>
          </div>
          {!isDefault && (
            <Button variant="outline" onClick={clearFilters}>
              Limpar filtros
            </Button>
          )}
        </header>

        <p className={styles.notice}>
          <IconInfo />
          Uma venda feita com o caixa sem internet fica pendente no PDV e só
          aparece aqui depois que ele a reenviar.
        </p>

        <SalesFilters
          key={filtersKey}
          filters={filters}
          preset={preset}
          products={productOptions}
          onPreset={(id) => changeFilters(presetPeriod(id, now))}
          onPeriod={(period) => changeFilters(period)}
          onProduct={(productId) => changeFilters({ productId })}
        />

        <section
          className={styles.card}
          aria-labelledby="sales-list-title"
          aria-busy={loading}
        >
          <header className={styles.cardHeader}>
            <h2 id="sales-list-title" className={styles.cardTitle}>
              <IconReceipt />
              Vendas Realizadas
            </h2>
            {hasSales && page && (
              <span className={styles.cardCaption}>
                Mostrando {page.items.length} de {page.totalCount}, da mais
                recente
              </span>
            )}
          </header>

          {loading && (
            <>
              <p className="visually-hidden" role="status">
                Carregando vendas…
              </p>
              <SalesSkeleton />
            </>
          )}

          {error && (
            <div className={styles.errorState} role="alert">
              <div>
                <p className={styles.errorTitle}>
                  Falha ao carregar o histórico de vendas
                </p>
                <p>{error} Confira a conexão com o servidor e tente de novo.</p>
              </div>
              <Button variant="primary" icon={<IconRetry />} onClick={reload}>
                Tentar novamente
              </Button>
            </div>
          )}

          {page && !hasSales && (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon}>
                <IconReceipt size={40} />
              </span>
              <p className={styles.emptyTitle}>Nenhuma venda no período</p>
              <p className={styles.emptyText}>
                Não há vendas registradas para os filtros escolhidos. Tente
                outro período ou outro produto.
              </p>
              {!isDefault && (
                <div className={styles.emptyActions}>
                  {preset !== 'today' && (
                    <Button
                      variant="primary"
                      onClick={() => changeFilters(presetPeriod('today', now))}
                    >
                      Exibir vendas de hoje
                    </Button>
                  )}
                  <Button variant="outline" onClick={clearFilters}>
                    Limpar filtros
                  </Button>
                </div>
              )}
            </div>
          )}

          {hasSales &&
            page &&
            (isPhone ? (
              <SalesCardList
                sales={page.items}
                showDay={showDay}
                selectedId={openSaleId}
                onOpen={openSale}
              />
            ) : (
              <div className={styles.tableScroll}>
                <SalesTable
                  sales={page.items}
                  showDay={showDay}
                  selectedId={openSaleId}
                  onOpen={openSale}
                />
              </div>
            ))}

          {hasSales && (
            <Pagination
              page={filters.page}
              totalPages={totalPages}
              onPageChange={(next) => applyFilters({ ...filters, page: next })}
              controls="arrows"
              label="Páginas de vendas"
              className={styles.pagination}
            />
          )}
        </section>

        {!error && (
          <TopProductsCard
            products={data?.topProducts ?? null}
            loading={loading}
          />
        )}
      </div>

      {openSaleId && (
        <SaleDetailPanel
          saleId={openSaleId}
          fullScreen={isPhone}
          onClose={closeSale}
        />
      )}
    </div>
  );
}
