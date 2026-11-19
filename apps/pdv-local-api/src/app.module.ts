import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { Sale } from './sales/sale.entity.js';
import { SalesModule } from './sales/sales.module.js';

@Module({
  imports: [
    // Lido no boot, e não no import: os testes trocam o arquivo do banco.
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'better-sqlite3',
        database: process.env.LOCAL_DB_PATH ?? 'pdv-local.sqlite',
        entities: [Sale],
        synchronize: true,
      }),
    }),
    SalesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
