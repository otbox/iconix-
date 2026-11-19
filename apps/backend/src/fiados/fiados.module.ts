import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Fiado } from './entities/fiado.entity.js';
import { FiadosController } from './fiados.controller.js';
import { FiadosService } from './fiados.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Fiado]), AuthModule],
  controllers: [FiadosController],
  providers: [FiadosService],
})
export class FiadosModule {}
