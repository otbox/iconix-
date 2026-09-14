import { Body, Controller, Get, Post } from '@nestjs/common';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { Sale } from './sale.entity.js';
import { SalesService } from './sales.service.js';

@Controller('sales')
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  @Post()
  create(@Body() dto: CreateSaleDto): Promise<Sale> {
    return this.salesService.create(dto);
  }

  @Get()
  findAll(): Promise<Sale[]> {
    return this.salesService.findAll();
  }
}
