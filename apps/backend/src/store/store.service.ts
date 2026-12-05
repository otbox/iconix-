import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DEFAULT_STORE_SETTINGS } from './default-store-settings.constant.js';
import { StoreDto } from './dto/store.dto.js';
import { UpdateStoreDto } from './dto/update-store.dto.js';
import {
  STORE_SETTINGS_ID,
  StoreSettings,
} from './entities/store-settings.entity.js';
import {
  findOpeningHoursError,
  getTodayHours,
  sortOpeningHours,
} from './opening-hours.util.js';

@Injectable()
export class StoreService implements OnModuleInit {
  constructor(
    @InjectRepository(StoreSettings)
    private readonly storeRepository: Repository<StoreSettings>,
  ) {}

  // A linha da loja nasce com os textos que o catálogo mostrava fixos; a
  // seed só roda com a tabela vazia, para não desfazer o que o PATCH mudou.
  async onModuleInit(): Promise<void> {
    await this.findOrCreateSettings();
  }

  async getStore(now: Date = new Date()): Promise<StoreDto> {
    return toStoreDto(await this.findOrCreateSettings(), now);
  }

  async update(dto: UpdateStoreDto, now: Date = new Date()): Promise<StoreDto> {
    if (dto.openingHours) {
      const error = findOpeningHoursError(dto.openingHours);
      if (error) throw new BadRequestException(error);
    }

    const settings = await this.findOrCreateSettings();
    // Ausente mantém o valor; null esconde o bloco (o whitelist do
    // ValidationPipe já tirou o que não é campo da loja).
    const changes = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    ) as Partial<StoreSettings>;
    if (dto.openingHours) {
      changes.openingHours = sortOpeningHours(dto.openingHours);
    }

    const saved = await this.storeRepository.save({ ...settings, ...changes });
    return toStoreDto(saved, now);
  }

  private async findOrCreateSettings(): Promise<StoreSettings> {
    const existing = await this.storeRepository.findOneBy({
      id: STORE_SETTINGS_ID,
    });
    if (existing) return existing;

    try {
      return await this.storeRepository.save(
        this.storeRepository.create({
          id: STORE_SETTINGS_ID,
          ...DEFAULT_STORE_SETTINGS,
        }),
      );
    } catch (error) {
      // Corrida: outra instância (ou outro arquivo de teste e2e) criou a
      // linha entre o findOneBy e o save. Vale a que ficou gravada.
      const created = await this.storeRepository.findOneBy({
        id: STORE_SETTINGS_ID,
      });
      if (created) return created;
      throw error;
    }
  }
}

export function toStoreDto(settings: StoreSettings, now: Date): StoreDto {
  const openingHours = sortOpeningHours(settings.openingHours);
  const { isOpen, today } = getTodayHours(openingHours, now);
  return {
    openingHours,
    isOpen,
    todayOpensAt: today?.opensAt ?? null,
    todayClosesAt: today?.closesAt ?? null,
    pickupAddress: settings.pickupAddress,
    warrantyTitle: settings.warrantyTitle,
    warrantyExchangePolicy: settings.warrantyExchangePolicy,
    warrantyPeriod: settings.warrantyPeriod,
    stockLocation: settings.stockLocation,
    newArrivalsNotice: settings.newArrivalsNotice,
    updatedAt: settings.updatedAt,
  };
}
