import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * Mínimo de estoque que vale para a loja toda, quando o produto não define o
 * dele. 3 unidades é o que o Sergio considera crítico (14/10: "com 3 ainda dá
 * para vender na semana, com 2 já precisa buscar... deixa três só").
 */
export const DEFAULT_STORE_MIN_STOCK = 3;

/** Id da única linha da tabela: a loja só tem uma configuração. */
export const STOCK_SETTINGS_ID = 1;

// Configuração de estoque da loja. Uma linha só (id 1), criada no boot.
@Entity('stock_settings')
export class StockSettings {
  @PrimaryColumn({ type: 'int' })
  id!: number;

  @Column({ type: 'int', default: DEFAULT_STORE_MIN_STOCK })
  defaultMinStock!: number;

  @UpdateDateColumn()
  updatedAt!: Date;
}
