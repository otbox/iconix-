import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BackendClient } from '../sync/backend-client.js';
import { SyncService } from '../sync/sync.service.js';
import { Sale } from './sale.entity.js';
import { SalesController } from './sales.controller.js';
import { SalesService } from './sales.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Sale])],
  controllers: [SalesController],
  providers: [SalesService, SyncService, BackendClient],
})
export class SalesModule {}
