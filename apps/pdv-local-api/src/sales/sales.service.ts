import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { Sale } from './sale.entity.js';

@Injectable()
export class SalesService {
  constructor(
    @InjectRepository(Sale)
    private readonly salesRepository: Repository<Sale>,
  ) {}

  create(dto: CreateSaleDto): Promise<Sale> {
    const sale = this.salesRepository.create(dto);
    return this.salesRepository.save(sale);
  }

  findAll(): Promise<Sale[]> {
    return this.salesRepository.find({ order: { createdAt: 'DESC' } });
  }
}
