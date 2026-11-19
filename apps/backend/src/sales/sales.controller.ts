import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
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
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import {
  FindSalesQueryDto,
  SalesDateRangeQueryDto,
  TopProductsQueryDto,
} from './dto/find-sales-query.dto.js';
import { SaleListDto, TopProductDto } from './dto/sale-list-response.dto.js';
import { RegisteredSaleDto, SaleDto } from './dto/sale-response.dto.js';
import { SalesSummaryDto } from './dto/sales-summary.dto.js';
import { SalesService } from './sales.service.js';

@ApiTags('sales')
@Controller('sales')
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  @Post()
  @ApiOperation({
    summary: 'Registra uma venda e desconta o estoque dos produtos',
    description:
      'Grava a venda e os itens e desconta o stockQuantity de cada produto ' +
      'numa única transação. A venda nunca é bloqueada por falta de saldo: ' +
      'o estoque pode ficar negativo, e os produtos abaixo de zero voltam ' +
      'em stockWarnings. O id é gerado pelo terminal; reenviar a mesma ' +
      'venda (sincronização offline) devolve a venda já gravada, com 200, ' +
      'sem descontar o estoque de novo.',
  })
  @ApiCreatedResponse({
    description: 'Venda registrada.',
    type: RegisteredSaleDto,
  })
  @ApiOkResponse({
    description:
      'Venda já registrada antes com o mesmo id; o estoque não foi descontado de novo.',
    type: RegisteredSaleDto,
  })
  @ApiBadRequestResponse({
    description: 'Payload inválido ou desconto maior que o subtotal.',
  })
  @ApiNotFoundResponse({ description: 'Produto não encontrado.' })
  async create(
    @Body() dto: CreateSaleDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<RegisteredSaleDto> {
    const { sale, created } = await this.salesService.register(dto);
    if (!created) {
      response.status(HttpStatus.OK);
    }
    return sale;
  }

  // As leituras do histórico e do painel ficam antes de :id, senão o Nest
  // tentaria ler "top-products" ou "summary" como o id de uma venda.
  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
  @ApiOperation({
    summary: 'Histórico de vendas do período, da mais recente',
    description:
      'Filtra por soldAt, com from e to (AAAA-MM-DD, inclusivos) no fuso ' +
      'America/Sao_Paulo; sem datas, vale hoje. Valores em centavos. ' +
      'Período sem vendas devolve items vazio.',
  })
  @ApiOkResponse({ description: 'Página de vendas.', type: SaleListDto })
  @ApiBadRequestResponse({
    description: 'Data inválida, from depois de to ou limit acima de 100.',
  })
  findAll(@Query() query: FindSalesQueryDto): Promise<SaleListDto> {
    return this.salesService.findAll(query);
  }

  @Get('top-products')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
  @ApiOperation({
    summary: 'Produtos mais vendidos do período, por unidades',
    description:
      'Mesmo período e forma de pagamento da listagem. Valores em centavos.',
  })
  @ApiOkResponse({ description: 'Ranking do período.', type: [TopProductDto] })
  @ApiBadRequestResponse({
    description: 'Data inválida, from depois de to ou limit acima de 100.',
  })
  findTopProducts(
    @Query() query: TopProductsQueryDto,
  ): Promise<TopProductDto[]> {
    return this.salesService.findTopProducts(query);
  }

  @Get('summary')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
  @ApiOperation({
    summary: 'Resumo de vendas do período, para o painel',
    description:
      'Contagem, totais bruto/desconto/líquido, ticket médio, divisão por ' +
      'forma de pagamento, os 5 mais vendidos e a hora da última venda. ' +
      'Filtra por soldAt, com from e to (AAAA-MM-DD, inclusivos) no fuso ' +
      'America/Sao_Paulo; sem datas, vale hoje. Valores em centavos. ' +
      'Período sem vendas devolve zeros e listas vazias.',
  })
  @ApiOkResponse({ description: 'Resumo do período.', type: SalesSummaryDto })
  @ApiBadRequestResponse({
    description: 'Data inválida ou from depois de to.',
  })
  getSummary(@Query() query: SalesDateRangeQueryDto): Promise<SalesSummaryDto> {
    return this.salesService.getSummary(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consulta uma venda registrada' })
  @ApiOkResponse({ description: 'Venda encontrada.', type: SaleDto })
  @ApiNotFoundResponse({ description: 'Venda não encontrada.' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<SaleDto> {
    return this.salesService.findOne(id);
  }
}
