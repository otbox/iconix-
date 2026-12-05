import {
  Column,
  CreateDateColumn,
  Entity,
  Generated,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import { Subcategory } from '../../categories/entities/subcategory.entity.js';
import { ProductImage } from './product-image.entity.js';
import {
  PRODUCT_BRAND_MAX_LENGTH,
  PRODUCT_COLLECTION_MAX_LENGTH,
  PRODUCT_HIGHLIGHTS_MAX_ITEMS,
  PRODUCT_VARIANT_MAX_LENGTH,
} from '../product-limits.js';
import { PROMOTION_TYPES, type PromotionType } from '../promotion.util.js';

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

  // Opcional e sempre da mesma categoria do produto (o ProductsService
  // confere). Os produtos de antes da subcategoria ficam com null.
  @ApiProperty({
    description: 'Subcategoria do produto (da mesma categoria) ou null.',
    nullable: true,
  })
  @Column({ type: 'uuid', nullable: true })
  subcategoryId!: string | null;

  // eager: toda leitura por find já traz o nome, que vai na resposta. O
  // SET NULL só protege o banco: a exclusão em uso é recusada antes (409).
  @ApiHideProperty()
  @ManyToOne(() => Subcategory, { eager: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'subcategoryId' })
  subcategory?: Relation<Subcategory> | null;

  // Marca e detalhe (variação, ex.: "Longa Duração"), que o ERP mostra
  // embaixo do nome. Opcionais: null quando o produto não tem.
  @ApiProperty({
    description: 'Marca do produto. Null quando não tem.',
    example: 'PowerMax',
    nullable: true,
    maxLength: PRODUCT_BRAND_MAX_LENGTH,
  })
  @Column({ type: 'varchar', length: PRODUCT_BRAND_MAX_LENGTH, nullable: true })
  brand!: string | null;

  @ApiProperty({
    description: 'Detalhe ou variação do produto. Null quando não tem.',
    example: 'Longa Duração',
    nullable: true,
    maxLength: PRODUCT_VARIANT_MAX_LENGTH,
  })
  @Column({
    type: 'varchar',
    length: PRODUCT_VARIANT_MAX_LENGTH,
    nullable: true,
  })
  variant!: string | null;

  // Coleção (texto livre, ex.: "Coleção Essencial"), que o catálogo mostra
  // ao lado da categoria. Null quando o produto não tem.
  @ApiProperty({
    description: 'Coleção do produto. Null quando não tem.',
    example: 'Coleção Essencial',
    nullable: true,
    maxLength: PRODUCT_COLLECTION_MAX_LENGTH,
  })
  @Column({
    type: 'varchar',
    length: PRODUCT_COLLECTION_MAX_LENGTH,
    nullable: true,
  })
  collection!: string | null;

  // Características da página do produto no catálogo, na ordem do ERP.
  // Lista vazia quando o produto não tem.
  @ApiProperty({
    description: 'Características do produto, na ordem de exibição.',
    example: ['Bateria com até 8 horas de uso'],
    type: [String],
    maxItems: PRODUCT_HIGHLIGHTS_MAX_ITEMS,
  })
  // Sem o '::jsonb': o TypeORM lê o default do banco sem o cast, e o job de migrations compara os dois.
  @Column({ type: 'jsonb', default: () => "'[]'" })
  highlights!: string[];

  // Armazenado em centavos (ex: 2090 = R$20,90) pra evitar imprecisão de ponto flutuante.
  // É o preço antes de qualquer desconto, o mesmo que o cliente paga no cartão.
  // O preço Pix e o valor do desconto não ficam no banco: saem de
  // calculatePixPricing (pricing.util.ts).
  @ApiProperty({
    description:
      'Preço base (sem desconto, o do cartão) em centavos (ex: 2090 = R$20,90)',
    example: 2090,
  })
  @Column({ type: 'int' })
  basePrice!: number;

  // Desconto do Pix sobre o preço base, em % com até 2 casas (0 = sem
  // desconto). O numeric do Postgres volta como texto: o transformer o devolve
  // como número.
  @ApiProperty({
    description: 'Desconto do Pix sobre o preço base, em % (0 = sem desconto)',
    example: 5,
  })
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 0,
    transformer: {
      to: (value: number | undefined) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  pixDiscountPercent!: number;

  // Promoção do produto (#243): uma por produto, vigente ou agendada; gravar
  // outra substitui. Os quatro campos vêm juntos ou ficam todos null. O
  // preço promocional não é gravado: sai de calculateEffectivePricing
  // (promotion.util.ts) na leitura.
  @ApiProperty({
    description: 'Tipo da promoção: percent (%) ou fixed (centavos).',
    enum: PROMOTION_TYPES,
    nullable: true,
  })
  @Column({ type: 'varchar', length: 10, nullable: true })
  promotionType!: PromotionType | null;

  @ApiProperty({
    description: 'Valor da promoção: % inteiro ou centavos, conforme o tipo.',
    nullable: true,
  })
  @Column({ type: 'int', nullable: true })
  promotionValue!: number | null;

  // date do Postgres: o TypeORM devolve o texto AAAA-MM-DD, sem fuso.
  @ApiProperty({
    description: 'Primeiro dia da promoção (AAAA-MM-DD, horário de São Paulo).',
    nullable: true,
  })
  @Column({ type: 'date', nullable: true })
  promotionStartsOn!: string | null;

  @ApiProperty({
    description:
      'Último dia da promoção, inclusive (AAAA-MM-DD, horário de São Paulo).',
    nullable: true,
  })
  @Column({ type: 'date', nullable: true })
  promotionEndsOn!: string | null;

  // Armazenado em centavos, igual basePrice. Não exposto no catálogo público.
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

  // Mínimo e ideal de estoque, em unidades: o produto fica crítico com o
  // saldo no mínimo ou abaixo dele. Null é "usa o mínimo padrão da loja"
  // (stock_settings), o que vale enquanto o cadastro não define um próprio
  // (ver PATCH /stock/:productId).
  @ApiProperty({
    description:
      'Estoque mínimo do próprio produto, em unidades. Null: usa o mínimo padrão da loja.',
    example: 10,
    nullable: true,
  })
  @Column({ type: 'int', nullable: true, default: null })
  minStock!: number | null;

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

  // Fornecedor de onde o produto costuma vir (#306), um por produto. Sem FK,
  // como o productId das movimentações: o service confere se o fornecedor
  // existe antes de ligar. Null nos produtos antigos e em quem não tem.
  @ApiProperty({ format: 'uuid', nullable: true })
  @Column({ type: 'uuid', nullable: true })
  supplierId!: string | null;

  // Persistido em vez de derivado de imageKey; fica desatualizado se STORAGE_PUBLIC_URL mudar (troca de bucket/CDN/provider) — considerar gerar em runtime a partir de imageKey nesse caso.
  @ApiProperty()
  @Column()
  imageUrl!: string;

  @ApiProperty()
  @Column()
  imageKey!: string;

  // Fotos adicionais, depois da principal (#163). Só vêm quando a busca
  // pede a relação; os DTOs tratam a ausência como "sem fotos extras".
  @OneToMany(() => ProductImage, (image) => image.product)
  extraImages?: Relation<ProductImage[]>;

  @ApiProperty({
    description: 'Se o produto deve aparecer no catálogo público.',
  })
  @Column({ type: 'boolean', default: true })
  isActiveInCatalog!: boolean;

  @ApiProperty({
    description:
      'Se o produto aparece em "Destaques da Semana" na vitrine do catálogo. Fora do catálogo, não aparece mesmo em destaque.',
  })
  @Column({ type: 'boolean', default: false })
  isFeatured!: boolean;

  @ApiProperty()
  @CreateDateColumn()
  createdAt!: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updatedAt!: Date;
}
