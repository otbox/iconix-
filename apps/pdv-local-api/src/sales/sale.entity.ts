import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';
import type { PaymentMethod } from './payment-methods.js';

export type LocalSaleItem = {
  productId: string;
  /** Nome no momento da venda; null nas pendentes antigas do navegador. */
  name: string | null;
  quantity: number;
  /** Preço cobrado, em centavos. */
  unitPrice: number;
};

// Venda gravada no computador do caixa (#170). Valores em centavos, como no
// backend. A tabela é outra (`pdv_sales`) e não a `sale` antiga: as vendas
// antigas tinham o total em reais e sem forma de pagamento, e mudar aquela
// tabela faria o `synchronize` do SQLite recriá-la e esbarrar nas colunas
// novas obrigatórias. A `sale` antiga fica como estava, só para consulta.
@Entity('pdv_sales')
export class Sale {
  // O mesmo id da venda no backend, gerado pelo terminal: reenviar não
  // duplica a venda em nenhum dos dois.
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { length: 20 })
  number: string;

  @Column('simple-json')
  items: LocalSaleItem[];

  @Column('int')
  subtotal: number;

  @Column('int', { default: 0 })
  discount: number;

  @Column('int')
  total: number;

  @Column('varchar', { length: 20 })
  paymentMethod: PaymentMethod;

  // Só no dinheiro; null no Pix e no cartão.
  @Column('int', { nullable: true })
  receivedAmount: number | null;

  @Column('int', { nullable: true })
  changeAmount: number | null;

  @Column('varchar', { length: 36, nullable: true })
  operatorId: string | null;

  @Column('varchar', { length: 100, nullable: true })
  operatorName: string | null;

  @Column('datetime')
  soldAt: Date;

  /** true depois que o backend aceitou a venda (2xx). */
  @Column({ default: false })
  synced: boolean;

  @Column('datetime', { nullable: true })
  syncedAt: Date | null;

  // Motivo da última recusa (4xx) do backend. Com ele preenchido, a venda
  // sai do envio automático e só volta pelo POST /sales/sync.
  @Column('text', { nullable: true })
  lastSyncError: string | null;

  // Venda com produto de exemplo (id provisório): o backend não conhece o
  // produto, então ela nunca é enviada e fica só no caixa.
  @Column({ default: false })
  localOnly: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
