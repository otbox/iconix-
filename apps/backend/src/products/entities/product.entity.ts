import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { type ProductCategory } from '../../common/constants/product-categories.constant.js';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 150 })
  name!: string;

  @Column({ length: 64, unique: true })
  barcode!: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  category!: ProductCategory | null;

  // Armazenado em centavos (ex: 1990 = R$19,90) pra evitar imprecisão de ponto flutuante.
  @Column({ type: 'int' })
  price!: number;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  // Persistido em vez de derivado de imageKey; fica desatualizado se STORAGE_PUBLIC_URL mudar (troca de bucket/CDN/provider) — considerar gerar em runtime a partir de imageKey nesse caso.
  @Column({ type: 'text', nullable: true })
  imageUrl!: string | null;

  @Column({ type: 'text', nullable: true })
  imageKey!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
