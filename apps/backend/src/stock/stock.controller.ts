import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateStockEntryBatchDto } from './dto/create-stock-entry-batch.dto.js';
import { CreateStockMovementDto } from './dto/create-stock-movement.dto.js';
import {
  FindMovementsQueryDto,
  MovementsPeriodQueryDto,
} from './dto/find-movements-query.dto.js';
import { UpdateStockSettingsDto } from './dto/update-stock-settings.dto.js';
import { UpdateStockDto } from './dto/update-stock.dto.js';
import { StockMovement } from './entities/stock-movement.entity.js';
import { StockSettingsService } from './stock-settings.service.js';
import { StockService } from './stock.service.js';
import type {
  StockBalanceImpact,
  StockItem,
  StockLocation,
  StockSettingsView,
  StockSummary,
} from './stock.types.js';

@ApiTags('stock')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
@UseGuards(JwtAuthGuard)
@Controller('stock')
export class StockController {
  constructor(
    private readonly stockService: StockService,
    private readonly settingsService: StockSettingsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Estoque de todos os produtos' })
  @ApiOkResponse({ description: 'Lista de estoques.' })
  findAll(): Promise<StockItem[]> {
    return this.stockService.findAll();
  }

  @Get('summary')
  @ApiOperation({ summary: 'Indicadores da tela de estoque' })
  @ApiOkResponse({ description: 'Críticos, entradas do dia e contagens.' })
  getSummary(): Promise<StockSummary> {
    return this.stockService.getSummary();
  }

  @Get('settings')
  @ApiOperation({ summary: 'Configuração de estoque da loja' })
  @ApiOkResponse({ description: 'Mínimo padrão da loja.' })
  getSettings(): Promise<StockSettingsView> {
    return this.settingsService.get();
  }

  // Antes do PATCH :productId, para "settings" não ser lido como um id.
  @Patch('settings')
  @ApiOperation({
    summary: 'Altera o mínimo padrão da loja',
    description:
      'Vale para os produtos sem mínimo próprio: os críticos passam a ser contados com ele.',
  })
  @ApiOkResponse({ description: 'Configuração atualizada.' })
  @ApiBadRequestResponse({ description: 'Mínimo negativo, decimal ou vazio.' })
  updateSettings(
    @Body() dto: UpdateStockSettingsDto,
  ): Promise<StockSettingsView> {
    return this.settingsService.update(dto.defaultMinStock);
  }

  @Get('locations')
  @ApiOperation({ summary: 'Locais de estoque (filtro "Local")' })
  @ApiOkResponse({ description: 'Locais usados pelos produtos.' })
  findLocations(): Promise<StockLocation[]> {
    return this.stockService.findLocations();
  }

  @Get('movements/impact')
  @ApiOperation({
    summary: 'Impacto das movimentações no balanço, no período',
    description:
      'Entradas, perdas / quebras, vendas e devoluções ao fornecedor ao custo, ' +
      'com o detalhe por tipo. O inventário conta pela diferença.',
  })
  @ApiOkResponse({ description: 'Resumo do período, valores em centavos.' })
  @ApiBadRequestResponse({ description: 'Data inválida ou from depois de to.' })
  getBalanceImpact(
    @Query() query: MovementsPeriodQueryDto,
  ): Promise<StockBalanceImpact> {
    return this.stockService.getBalanceImpact(query);
  }

  @Get('movements')
  @ApiOperation({ summary: 'Movimentações registradas, da mais nova' })
  @ApiOkResponse({ description: 'Lista de movimentações.' })
  @ApiBadRequestResponse({
    description:
      'productId, type, limit ou data inválidos, ou from depois de to.',
  })
  findMovements(
    @Query() query: FindMovementsQueryDto,
  ): Promise<StockMovement[]> {
    return this.stockService.findMovements(query);
  }

  @Post('movements')
  @ApiOperation({
    summary: 'Registra entrada, devolução, ajuste ou inventário',
    description:
      'Grava a movimentação e atualiza o estoque do produto numa transação. ' +
      'Numa compra com unitCost, o custo do produto passa a ser esse. ' +
      'Devolve o estoque do produto atualizado.',
  })
  @ApiCreatedResponse({ description: 'Movimentação registrada.' })
  @ApiBadRequestResponse({
    description: 'Quantidade inválida, ou ajuste maior que o estoque.',
  })
  @ApiNotFoundResponse({ description: 'Produto não encontrado.' })
  registerMovement(@Body() dto: CreateStockMovementDto): Promise<StockItem> {
    return this.stockService.registerMovement(dto);
  }

  @Post('movements/batch')
  @ApiOperation({
    summary: 'Entrada por leitura: vários produtos de uma vez (#308)',
    description:
      'Cada item (código de barras, código interno ou productId, e a ' +
      'quantidade) entra como uma compra, numa transação só. Um código que ' +
      'não existe desfaz o lote inteiro. Devolve o estoque de cada produto.',
  })
  @ApiCreatedResponse({ description: 'Entrada registrada.' })
  @ApiBadRequestResponse({
    description:
      'Lote vazio, quantidade menor que 1 ou supplierId inexistente.',
  })
  @ApiNotFoundResponse({
    description:
      'Algum código do lote não é de nenhum produto; nada é gravado.',
  })
  registerEntryBatch(
    @Body() dto: CreateStockEntryBatchDto,
  ): Promise<StockItem[]> {
    return this.stockService.registerEntryBatch(dto);
  }

  @Patch(':productId')
  @ApiOperation({
    summary: 'Altera mínimo, ideal ou endereço do produto',
    description: 'minStock null faz o produto voltar ao mínimo padrão da loja.',
  })
  @ApiOkResponse({ description: 'Estoque do produto atualizado.' })
  @ApiBadRequestResponse({ description: 'Mínimo negativo, decimal ou vazio.' })
  @ApiNotFoundResponse({ description: 'Produto não encontrado.' })
  updateStock(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Body() dto: UpdateStockDto,
  ): Promise<StockItem> {
    return this.stockService.updateStock(productId, dto);
  }
}
