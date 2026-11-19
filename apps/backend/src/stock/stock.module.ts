import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Product } from '../products/entities/product.entity.js';
import { SuppliersModule } from '../suppliers/suppliers.module.js';
import { StockMovement } from './entities/stock-movement.entity.js';
import { StockController } from './stock.controller.js';
import { StockService } from './stock.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product, StockMovement]),
    AuthModule,
    SuppliersModule,
  ],
  controllers: [StockController],
  providers: [StockService],
})
export class StockModule {}
