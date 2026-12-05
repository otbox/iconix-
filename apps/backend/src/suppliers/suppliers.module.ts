import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Supplier } from './entities/supplier.entity.js';
import { SuppliersController } from './suppliers.controller.js';
import { SuppliersService } from './suppliers.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Supplier]), AuthModule],
  controllers: [SuppliersController],
  providers: [SuppliersService],
  // Produtos e estoque ligam e mostram o fornecedor.
  exports: [SuppliersService],
})
export class SuppliersModule {}
