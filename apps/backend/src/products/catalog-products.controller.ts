import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CatalogProductDto } from './dto/catalog-product.dto.js';
import { ProductsService } from './products.service.js';

@ApiTags('catalog')
@Controller('catalog/products')
export class CatalogProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'Lista os produtos ativos no catálogo' })
  @ApiOkResponse({
    description: 'Lista de produtos ativos no catálogo.',
    type: [CatalogProductDto],
  })
  async findAll(): Promise<CatalogProductDto[]> {
    const products = await this.productsService.findAllActiveInCatalog();
    return products.map(CatalogProductDto.fromProduct);
  }
}
