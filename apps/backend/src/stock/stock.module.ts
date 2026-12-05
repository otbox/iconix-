import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Product } from '../products/entities/product.entity.js';
import { SuppliersModule } from '../suppliers/suppliers.module.js';
import { StockMovement } from './entities/stock-movement.entity.js';
import { StockSettings } from './entities/stock-settings.entity.js';
import { StockSettingsService } from './stock-settings.service.js';
import { StockController } from './stock.controller.js';
import { StockService } from './stock.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product, StockMovement, StockSettings]),
    AuthModule,
    SuppliersModule,
  ],
  controllers: [StockController],
  providers: [StockService, StockSettingsService],
  // Produtos devolve o mínimo que vale, que depende do padrão da loja.
  exports: [StockSettingsService],
})
export class StockModule {}
