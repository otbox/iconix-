import { ApiProperty } from '@nestjs/swagger';
import { Product } from '../entities/product.entity.js';

// Uma foto do produto como o ERP a recebe. A principal vem primeiro, sem id
// (ela é trocada pelo PATCH do produto, não removida pela rota de fotos).
export class ProductImageResponseDto {
  @ApiProperty({
    description:
      'Id da foto adicional, usado no DELETE /products/:id/images/:imageId. Null na foto principal.',
    nullable: true,
  })
  id!: string | null;

  @ApiProperty()
  url!: string;

  @ApiProperty({ description: 'true só na foto principal.' })
  isMain!: boolean;
}

/** As fotos do produto, a principal primeiro e as adicionais na ordem. */
export function listProductImages(product: Product): ProductImageResponseDto[] {
  const extras = [...(product.extraImages ?? [])].sort(
    (a, b) => a.position - b.position,
  );
  return [
    { id: null, url: product.imageUrl, isMain: true },
    ...extras.map((image) => ({
      id: image.id,
      url: image.url,
      isMain: false,
    })),
  ];
}
