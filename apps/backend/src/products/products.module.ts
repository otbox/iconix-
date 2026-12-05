import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { CategoriesModule } from '../categories/categories.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { SuppliersModule } from '../suppliers/suppliers.module.js';
import { CatalogProductsController } from './catalog-products.controller.js';
import { CatalogSearchesController } from './catalog-searches.controller.js';
import { CatalogSearchesService } from './catalog-searches.service.js';
import { CatalogSearch } from './entities/catalog-search.entity.js';
import { StockMovement } from '../stock/entities/stock-movement.entity.js';
import { StockModule } from '../stock/stock.module.js';
import { ProductImage } from './entities/product-image.entity.js';
import { Product } from './entities/product.entity.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Product,
      ProductImage,
      StockMovement,
      CatalogSearch,
    ]),
    AuthModule,
    StorageModule,
    CategoriesModule,
    SuppliersModule,
    StockModule,
  ],
  controllers: [
    ProductsController,
    CatalogProductsController,
    CatalogSearchesController,
  ],
  providers: [ProductsService, CatalogSearchesService],
})
export class ProductsModule {}
