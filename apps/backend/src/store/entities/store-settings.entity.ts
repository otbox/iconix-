import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import type { OpeningHours } from '../opening-hours.util.js';

/** Id da única linha da tabela (loja única). */
export const STORE_SETTINGS_ID = 1;

// PROVISÓRIO (a confirmar com o PO): loja única, então a tabela tem uma
// linha só (id 1). Texto null = o catálogo não mostra aquele bloco. O
// WhatsApp não fica aqui: continua na variável de ambiente do catálogo (#272).
@Entity('store_settings')
export class StoreSettings {
  @PrimaryColumn({ type: 'int' })
  id!: number;

  @Column({ type: 'jsonb' })
  openingHours!: OpeningHours[];

  @Column({ type: 'varchar', length: 300, nullable: true })
  pickupAddress!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  warrantyTitle!: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  warrantyExchangePolicy!: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  warrantyPeriod!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  stockLocation!: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  newArrivalsNotice!: string | null;

  @UpdateDateColumn()
  updatedAt!: Date;
}
