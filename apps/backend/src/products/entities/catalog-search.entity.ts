import {
  CreateDateColumn,
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

// Uma linha por busca confirmada no catálogo público. Guarda só o termo
// normalizado e a data: nada que identifique o cliente (nem IP).
@Entity('catalog_searches')
export class CatalogSearch {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 100 })
  term!: string;

  // O ranking só lê os últimos dias: o índice evita varrer o histórico todo.
  @Index()
  @CreateDateColumn({ type: 'timestamptz' })
  searchedAt!: Date;
}
