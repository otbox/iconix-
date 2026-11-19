import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { CategoriesController } from './categories.controller.js';
import { CategoriesService } from './categories.service.js';
import { Category } from './entities/category.entity.js';
import { Subcategory } from './entities/subcategory.entity.js';
import { SubcategoriesController } from './subcategories.controller.js';
import { SubcategoriesService } from './subcategories.service.js';
import { Product } from '../products/entities/product.entity.js';

@Module({
  // Product só para contar quem usa a categoria (ou a subcategoria) antes de
  // excluí-la; o ProductsModule importa este módulo, então o repositório vem
  // direto.
  imports: [
    TypeOrmModule.forFeature([Category, Subcategory, Product]),
    AuthModule,
  ],
  controllers: [CategoriesController, SubcategoriesController],
  providers: [CategoriesService, SubcategoriesService],
  exports: [CategoriesService, SubcategoriesService],
})
export class CategoriesModule {}
