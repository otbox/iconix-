// Formatos do Histórico de Vendas: o backend manda centavos e datas em UTC;
// a tela mostra reais e o horário local do navegador (o da loja).

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
});

const dayFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
});

const fullDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** "R$ 129,90" a partir de 12990 centavos. */
export function formatCents(cents: number): string {
  // O Intl separa "R$" do valor com um espaço que não quebra; o teste e o
  // leitor de tela leem um espaço comum.
  return currencyFormatter.format(cents / 100).replace(/\s/g, ' ');
}

/** "16:42" no horário local. */
export function formatSaleTime(iso: string): string {
  return timeFormatter.format(new Date(iso));
}

/** "17/11" no horário local. */
export function formatSaleDay(iso: string): string {
  return dayFormatter.format(new Date(iso));
}

/** "17/11/2026 16:42" no horário local. */
export function formatSaleDateTime(iso: string): string {
  const date = new Date(iso);
  return `${fullDateFormatter.format(date)} ${timeFormatter.format(date)}`;
}

/** "1 item", "3 itens". */
export function formatItemsCount(count: number): string {
  return `${count} ${count === 1 ? 'item' : 'itens'}`;
}

/** "1 venda", "32 vendas". */
export function formatSalesCount(count: number): string {
  return `${count} ${count === 1 ? 'venda' : 'vendas'}`;
}
