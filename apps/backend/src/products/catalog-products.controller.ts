import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CatalogSearchesService } from './catalog-searches.service.js';
import { CatalogProductDto } from './dto/catalog-product.dto.js';
import { ProductFilterQueryDto } from './dto/product-filter-query.dto.js';
import { MostSearchedQueryDto } from './dto/most-searched-query.dto.js';
import { ProductsService } from './products.service.js';

@ApiTags('catalog')
@Controller('catalog/products')
export class CatalogProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly catalogSearchesService: CatalogSearchesService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Lista os produtos ativos no catálogo, com filtro opcional por categoria e subcategoria',
    description:
      'Os preços já são os em vigor: dentro do período de uma promoção, o promocional, com originalPrice, originalPixPrice e promotionEndsAt.',
  })
  @ApiOkResponse({
    description: 'Lista de produtos ativos no catálogo.',
    type: [CatalogProductDto],
  })
  @ApiBadRequestResponse({ description: 'subcategoryId não é um UUID.' })
  async findAll(
    @Query() filter: ProductFilterQueryDto,
  ): Promise<CatalogProductDto[]> {
    const products = await this.productsService.findAllActiveInCatalog(filter);
    // O mesmo instante para a lista toda: a promoção vale ou não para todos.
    const now = new Date();
    return products.map((product) =>
      CatalogProductDto.fromProduct(product, now),
    );
  }

  // Declarada antes de qualquer rota com /:id, senão "most-searched" seria
  // lido como um id.
  @Get('most-searched')
  @ApiOperation({
    summary: 'Lista os produtos ativos mais buscados nos últimos 7 dias',
  })
  @ApiOkResponse({
    description:
      'Do mais para o menos buscado; completa com os produtos ativos mais recentes quando faltam buscas.',
    type: [CatalogProductDto],
  })
  @ApiBadRequestResponse({ description: 'limit fora de 1 a 10.' })
  async findMostSearched(
    @Query() query: MostSearchedQueryDto,
  ): Promise<CatalogProductDto[]> {
    const products = await this.catalogSearchesService.findMostSearched(
      query.limit,
    );
    const now = new Date();
    return products.map((product) =>
      CatalogProductDto.fromProduct(product, now),
    );
  }
}
