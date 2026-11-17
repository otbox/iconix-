import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { CategoriesModule } from '../categories/categories.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { CatalogProductsController } from './catalog-products.controller.js';
import { StockMovement } from '../stock/entities/stock-movement.entity.js';
import { ProductImage } from './entities/product-image.entity.js';
import { Product } from './entities/product.entity.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product, ProductImage, StockMovement]),
    AuthModule,
    StorageModule,
    CategoriesModule,
  ],
  controllers: [ProductsController, CatalogProductsController],
  providers: [ProductsService],
})
export class ProductsModule {}
