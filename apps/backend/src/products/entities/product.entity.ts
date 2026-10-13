import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import {
  PRODUCT_CATEGORIES,
  type ProductCategory,
} from '../../common/constants/product-categories.constant.js';

@Entity('products')
export class Product {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({ maxLength: 150 })
  @Column({ length: 150 })
  name!: string;

  @ApiProperty({ enum: PRODUCT_CATEGORIES })
  @Column({ type: 'varchar', length: 100 })
  category!: ProductCategory;

  // Armazenado em centavos (ex: 1990 = R$19,90) pra evitar imprecisão de ponto flutuante.
  @ApiProperty({
    description:
      'Preço à vista (Pix/dinheiro) em centavos (ex: 1990 = R$19,90)',
    example: 1990,
  })
  @Column({ type: 'int' })
  cashPrice!: number;

  // Preço repassado com os juros da maquininha. Sempre exibido junto do
  // cashPrice no catálogo, com menos destaque visual.
  @ApiProperty({
    description: 'Preço no cartão em centavos (ex: 2090 = R$20,90)',
    example: 2090,
  })
  @Column({ type: 'int' })
  cardPrice!: number;

  // Armazenado em centavos, igual cashPrice/cardPrice. Não exposto no catálogo público.
  // Default 0 quando não informado no cadastro (custo desconhecido/nulo != erro).
  @ApiProperty({
    description: 'Preço de custo em centavos (ex: 990 = R$9,90)',
    example: 990,
  })
  @Column({ type: 'int', default: 0 })
  costPrice!: number;

  // Pode ficar negativo: a venda nunca é bloqueada por falta de saldo (o PDV
  // vende o que está no balcão), só avisa. Não exposto no catálogo público.
  @ApiProperty({
    description:
      'Quantidade em estoque, em unidades. Fica negativa quando uma venda sai sem saldo.',
    example: 12,
  })
  @Column({ type: 'int', default: 0 })
  stockQuantity!: number;

  @ApiProperty({ maxLength: 2000, nullable: true })
  @Column({ type: 'text', nullable: true })
  description!: string | null;

  // Persistido em vez de derivado de imageKey; fica desatualizado se STORAGE_PUBLIC_URL mudar (troca de bucket/CDN/provider) — considerar gerar em runtime a partir de imageKey nesse caso.
  @ApiProperty()
  @Column()
  imageUrl!: string;

  @ApiProperty()
  @Column()
  imageKey!: string;

  @ApiProperty({
    description: 'Se o produto deve aparecer no catálogo público.',
  })
  @Column({ type: 'boolean', default: true })
  isActiveInCatalog!: boolean;

  @ApiProperty()
  @CreateDateColumn()
  createdAt!: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updatedAt!: Date;
}
