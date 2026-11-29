import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CatalogSearchesService } from './catalog-searches.service.js';
import { RecordCatalogSearchDto } from './dto/record-catalog-search.dto.js';

// Rota pública: o catálogo registra cada busca confirmada pelo cliente para
// montar o ranking de mais buscados.
@ApiTags('catalog')
@Controller('catalog/searches')
export class CatalogSearchesController {
  constructor(
    private readonly catalogSearchesService: CatalogSearchesService,
  ) {}

  @Post()
  @HttpCode(204)
  @ApiOperation({ summary: 'Registra uma busca feita no catálogo' })
  @ApiNoContentResponse({ description: 'Busca registrada.' })
  @ApiBadRequestResponse({
    description: 'Termo vazio ou com mais de 100 caracteres.',
  })
  async record(@Body() dto: RecordCatalogSearchDto): Promise<void> {
    await this.catalogSearchesService.record(dto.term);
  }
}
