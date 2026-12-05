import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import {
  buildConnectionOptions,
  MIGRATIONS_GLOB,
  shouldRunMigrationsOnBoot,
} from './database/database.config.js';
import { FiadosModule } from './fiados/fiados.module.js';
import { OperatorsModule } from './operators/operators.module.js';
import { ProductsModule } from './products/products.module.js';
import { SalesModule } from './sales/sales.module.js';
import { StockModule } from './stock/stock.module.js';
import { StoreModule } from './store/store.module.js';
import { SuppliersModule } from './suppliers/suppliers.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        // O ConfigService lê o .env e o process.env; o lookup é o mesmo que
        // o DataSource do CLI faz (src/database/data-source.ts).
        const env = {
          DB_HOST: config.get<string>('DB_HOST'),
          DB_PORT: config.get<string>('DB_PORT'),
          DB_USERNAME: config.get<string>('DB_USERNAME'),
          DB_PASSWORD: config.get<string>('DB_PASSWORD'),
          DB_NAME: config.get<string>('DB_NAME'),
          DB_MIGRATIONS_RUN: config.get<string>('DB_MIGRATIONS_RUN'),
          NODE_ENV: config.get<string>('NODE_ENV'),
        };
        const migrationsRun = shouldRunMigrationsOnBoot(env);
        return {
          ...buildConnectionOptions(env),
          autoLoadEntities: true,
          // O schema só muda por migration (ADR-0006), nunca pelo TypeORM.
          synchronize: false,
          migrationsRun,
          // Só carrega os arquivos quando vai aplicá-los: nos testes (que
          // rodam do .ts) as migrations são aplicadas antes, pelo globalSetup.
          migrations: migrationsRun ? [MIGRATIONS_GLOB] : [],
        };
      },
    }),
    AuthModule,
    CategoriesModule,
    FiadosModule,
    OperatorsModule,
    ProductsModule,
    SalesModule,
    StockModule,
    StoreModule,
    SuppliersModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
