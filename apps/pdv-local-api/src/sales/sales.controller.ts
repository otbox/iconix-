import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import type { StockWarning } from '../sync/backend-client.js';
import { SyncService, type SyncSummary } from '../sync/sync.service.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { Sale } from './sale.entity.js';
import { SalesService } from './sales.service.js';

type RegisteredSale = Sale & { stockWarnings: StockWarning[] };

function parseSynced(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new BadRequestException('synced deve ser true ou false.');
}

@Controller('sales')
export class SalesController {
  constructor(
    private readonly salesService: SalesService,
    private readonly syncService: SyncService,
  ) {}

  /**
   * Grava a venda (201) e tenta mandá-la ao backend na hora. O mesmo id de
   * novo devolve a venda já gravada, com 200.
   */
  @Post()
  async create(
    @Body() dto: CreateSaleDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<RegisteredSale> {
    const { sale, created, stockWarnings } =
      await this.salesService.register(dto);
    if (!created) response.status(HttpStatus.OK);
    return { ...sale, stockWarnings };
  }

  /** `?synced=false`: as que ainda vão para o backend. */
  @Get()
  findAll(@Query('synced') synced?: string): Promise<Sale[]> {
    return this.salesService.findAll(parseSynced(synced));
  }

  /** "Reenviar pendentes": manda agora todas, inclusive as recusadas antes. */
  @Post('sync')
  @HttpCode(HttpStatus.OK)
  sync(): Promise<SyncSummary> {
    return this.syncService.syncPending({ includeRefused: true });
  }
}
