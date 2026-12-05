import { ApiProperty } from '@nestjs/swagger';
import { Product } from '../entities/product.entity.js';
import type { Supplier } from '../../suppliers/entities/supplier.entity.js';
import { calculatePixPricing } from '../pricing.util.js';

// Produto como o ERP o recebe. No lugar da entidade, para o preço Pix e o
// valor do desconto, que não existem no banco, saírem junto com o resto.
export class ProductResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({
    description:
      'Código interno do produto, gerado pelo backend e imutável (ex: "Y5ZQC").',
    example: 'Y5ZQC',
    nullable: true,
  })
  code!: string | null;

  @ApiProperty({ maxLength: 150 })
  name!: string;

  @ApiProperty({
    description: 'Código de barras (EAN-8, UPC-A, EAN-13 ou GTIN-14).',
    example: '7891033481026',
    nullable: true,
  })
  barcode!: string | null;

  @ApiProperty({ maxLength: 100 })
  category!: string;

  @ApiProperty({
    description: 'Id da subcategoria (da mesma categoria) ou null.',
    nullable: true,
  })
  subcategoryId!: string | null;

  @ApiProperty({
    description: 'Nome da subcategoria ou null.',
    nullable: true,
    example: 'Type-C',
  })
  subcategory!: string | null;

  @ApiProperty({
    description: 'Preço de custo em centavos (ex: 990 = R$9,90)',
    example: 990,
  })
  costPrice!: number;

  @ApiProperty({
    description:
      'Preço base (sem desconto, o do cartão) em centavos (ex: 2090 = R$20,90)',
    example: 2090,
  })
  basePrice!: number;

  @ApiProperty({
    description: 'Desconto do Pix sobre o preço base, em % (0 = sem desconto)',
    example: 5,
  })
  pixDiscountPercent!: number;

  @ApiProperty({
    description:
      'Desconto do Pix em centavos (preço base − preço Pix). Calculado, somente leitura.',
    example: 104,
  })
  pixDiscountAmount!: number;

  @ApiProperty({
    description:
      'Preço no Pix/dinheiro em centavos, com o desconto aplicado. Calculado, somente leitura.',
    example: 1986,
  })
  pixPrice!: number;

  @ApiProperty({
    description:
      'Quantidade em estoque, em unidades. Fica negativa quando uma venda sai sem saldo.',
    example: 12,
  })
  stockQuantity!: number;

  @ApiProperty({
    description:
      'Estoque mínimo que vale para o produto, em unidades: o dele ou, sem um, o padrão da loja. No mínimo ou abaixo, o produto é crítico.',
    example: 10,
  })
  minStock!: number;

  @ApiProperty({
    description:
      'Estoque mínimo do próprio produto; null quando ele usa o padrão da loja.',
    example: 10,
    nullable: true,
  })
  productMinStock!: number | null;

  @ApiProperty({ description: 'Estoque ideal, em unidades.', example: 40 })
  idealStock!: number;

  @ApiProperty({ nullable: true, maxLength: 100 })
  location!: string | null;

  @ApiProperty({ nullable: true, maxLength: 100 })
  sublocation!: string | null;

  @ApiProperty({ maxLength: 2000, nullable: true })
  description!: string | null;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    description: 'Fornecedor do produto (#306). Null quando não tem.',
  })
  supplierId!: string | null;

  @ApiProperty({
    nullable: true,
    example: 'Distrib. Elétrica',
    description:
      'Nome do fornecedor do produto, para a lista não buscar um por um. Null sem fornecedor.',
  })
  supplierName!: string | null;

  @ApiProperty()
  imageUrl!: string;

  @ApiProperty()
  imageKey!: string;

  @ApiProperty({
    description: 'Se o produto deve aparecer no catálogo público.',
  })
  isActiveInCatalog!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  /**
   * `defaultMinStock`: o mínimo padrão da loja, para quem não tem o próprio.
   * `suppliers` traz os fornecedores pelo id (SuppliersService.findByIds);
   * sem ele, ou com um id que não está lá, o nome sai null.
   */
  static fromProduct(
    product: Product,
    defaultMinStock: number,
    suppliers?: ReadonlyMap<string, Supplier>,
  ): ProductResponseDto {
    const { pixPrice, pixDiscountAmount } = calculatePixPricing(
      product.basePrice,
      product.pixDiscountPercent,
    );
    const dto = new ProductResponseDto();
    dto.id = product.id;
    dto.code = product.code;
    dto.name = product.name;
    dto.barcode = product.barcode;
    dto.category = product.category;
    dto.subcategoryId = product.subcategoryId ?? null;
    dto.subcategory = product.subcategory?.name ?? null;
    dto.costPrice = product.costPrice;
    dto.basePrice = product.basePrice;
    dto.pixDiscountPercent = product.pixDiscountPercent;
    dto.pixDiscountAmount = pixDiscountAmount;
    dto.pixPrice = pixPrice;
    dto.stockQuantity = product.stockQuantity;
    dto.minStock = product.minStock ?? defaultMinStock;
    dto.productMinStock = product.minStock;
    dto.idealStock = product.idealStock;
    dto.location = product.location;
    dto.sublocation = product.sublocation;
    dto.description = product.description;
    dto.supplierId = product.supplierId ?? null;
    dto.supplierName = product.supplierId
      ? (suppliers?.get(product.supplierId)?.name ?? null)
      : null;
    dto.imageUrl = product.imageUrl;
    dto.imageKey = product.imageKey;
    dto.isActiveInCatalog = product.isActiveInCatalog;
    dto.createdAt = product.createdAt;
    dto.updatedAt = product.updatedAt;
    return dto;
  }
}
