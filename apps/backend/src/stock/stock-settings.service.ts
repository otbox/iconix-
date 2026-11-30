import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Product } from '../products/entities/product.entity.js';
import {
  DEFAULT_STORE_MIN_STOCK,
  STOCK_SETTINGS_ID,
  StockSettings,
} from './entities/stock-settings.entity.js';
import type { StockSettingsView } from './stock.types.js';

@Injectable()
export class StockSettingsService implements OnApplicationBootstrap {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(StockSettings)
    private readonly settings: Repository<StockSettings>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.ensureSettings();
  }

  /**
   * Cria a configuração da loja na primeira vez que o backend sobe com ela.
   * Nessa hora, os produtos com mínimo 0 (o default de antes, "cadastro não
   * definiu") passam a usar o mínimo da loja. Depois, um 0 é o mínimo que
   * alguém gravou de propósito e fica. Pode rodar quantas vezes for.
   */
  async ensureSettings(): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      // O RETURNING só traz a linha quando ela nasceu agora.
      const inserted: unknown[] = await manager.query(
        `INSERT INTO stock_settings (id, "defaultMinStock")
         VALUES ($1, $2)
         ON CONFLICT (id) DO NOTHING
         RETURNING id`,
        [STOCK_SETTINGS_ID, DEFAULT_STORE_MIN_STOCK],
      );
      if (inserted.length === 0) return;
      await manager.update(Product, { minStock: 0 }, { minStock: null });
    });
  }

  async get(): Promise<StockSettingsView> {
    return { defaultMinStock: await this.getDefaultMinStock() };
  }

  /** Mínimo da loja; sem a linha (banco limpo), o padrão de 3 unidades. */
  async getDefaultMinStock(): Promise<number> {
    const row = await this.settings.findOneBy({ id: STOCK_SETTINGS_ID });
    return row?.defaultMinStock ?? DEFAULT_STORE_MIN_STOCK;
  }

  async update(defaultMinStock: number): Promise<StockSettingsView> {
    await this.settings.upsert({ id: STOCK_SETTINGS_ID, defaultMinStock }, [
      'id',
    ]);
    return { defaultMinStock };
  }
}
