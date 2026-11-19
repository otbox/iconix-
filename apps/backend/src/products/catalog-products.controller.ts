import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CatalogProductDto } from './dto/catalog-product.dto.js';
import { ProductsService } from './products.service.js';

@ApiTags('catalog')
@Controller('catalog/products')
export class CatalogProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista os produtos ativos no catálogo',
    description:
      'Os preços já são os em vigor: dentro do período de uma promoção, o promocional, com originalPrice, originalPixPrice e promotionEndsAt.',
  })
  @ApiOkResponse({
    description: 'Lista de produtos ativos no catálogo.',
    type: [CatalogProductDto],
  })
  async findAll(): Promise<CatalogProductDto[]> {
    const products = await this.productsService.findAllActiveInCatalog();
    // O mesmo instante para a lista toda: a promoção vale ou não para todos.
    const now = new Date();
    return products.map((product) =>
      CatalogProductDto.fromProduct(product, now),
    );
  }
}
