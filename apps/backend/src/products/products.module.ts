import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriesModule } from '../categories/categories.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { CatalogProductsController } from './catalog-products.controller.js';
import { Product } from './entities/product.entity.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product]),
    StorageModule,
    CategoriesModule,
  ],
  controllers: [ProductsController, CatalogProductsController],
  providers: [ProductsService],
})
export class ProductsModule {}
