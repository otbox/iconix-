import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { RegisteredSaleDto, SaleDto } from './dto/sale-response.dto.js';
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

  @Get(':id')
  @ApiOperation({ summary: 'Consulta uma venda registrada' })
  @ApiOkResponse({ description: 'Venda encontrada.', type: SaleDto })
  @ApiNotFoundResponse({ description: 'Venda não encontrada.' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<SaleDto> {
    return this.salesService.findOne(id);
  }
}
