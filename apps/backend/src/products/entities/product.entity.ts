import {
  Column,
  CreateDateColumn,
  Entity,
  Generated,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

@Entity('products')
export class Product {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // Sequência que começa em 1 e dá origem ao `code`. Fica fora da API
  // (select: false) para ninguém ver a ordem nem quantos produtos existem.
  // Ao entrar numa tabela com produtos, o SERIAL do Postgres já numera os
  // antigos.
  @Column({ type: 'int', unique: true, select: false })
  @Generated('increment')
  codeNumber!: number;

  // Código interno gerado pelo backend a partir do codeNumber (ver
  // product-code.util.ts) e que nunca muda. Nullable só para a coluna entrar
  // numa tabela que já tem produtos: o boot preenche os que estão sem.
  @ApiProperty({
    description:
      'Código interno do produto, gerado pelo backend e imutável (ex: "Y5ZQC").',
    example: 'Y5ZQC',
  })
  @Column({ type: 'varchar', length: 16, unique: true, nullable: true })
  code!: string | null;

  @ApiProperty({ maxLength: 150 })
  @Column({ length: 150 })
  name!: string;

  @ApiProperty({
    description:
      'Código de barras (EAN-8, UPC-A, EAN-13 ou GTIN-14). Null quando o produto não tem.',
    example: '7891033481026',
    nullable: true,
  })
  @Column({ type: 'varchar', length: 14, unique: true, nullable: true })
  barcode!: string | null;

  @ApiProperty({ maxLength: 100 })
  @Column({ type: 'varchar', length: 100 })
  category!: string;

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

  // Mínimo e ideal de estoque, em unidades: o produto fica crítico abaixo do
  // mínimo. Zero enquanto o cadastro não define (ver PATCH /stock/:productId).
  @ApiProperty({ description: 'Estoque mínimo, em unidades.', example: 10 })
  @Column({ type: 'int', default: 0 })
  minStock!: number;

  @ApiProperty({ description: 'Estoque ideal, em unidades.', example: 40 })
  @Column({ type: 'int', default: 0 })
  idealStock!: number;

  // Endereço na loja, ex.: "Corredor A-02" e o complemento "Gaveta 01 (Balcão)".
  @ApiProperty({ nullable: true, maxLength: 100 })
  @Column({ type: 'varchar', length: 100, nullable: true })
  location!: string | null;

  @ApiProperty({ nullable: true, maxLength: 100 })
  @Column({ type: 'varchar', length: 100, nullable: true })
  sublocation!: string | null;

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
