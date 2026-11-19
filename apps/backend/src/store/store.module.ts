import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { StoreSettings } from './entities/store-settings.entity.js';
import { StoreController } from './store.controller.js';
import { StoreService } from './store.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([StoreSettings]), AuthModule],
  controllers: [StoreController],
  providers: [StoreService],
})
export class StoreModule {}
