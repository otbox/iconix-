import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { Product } from '../entities/product.entity.js';
import { CatalogProductDto } from './catalog-product.dto.js';
import { ProductResponseDto } from './product-response.dto.js';
import { SetPromotionDto } from './set-promotion.dto.js';

// Promoção (#243): o corpo do PUT e os preços em vigor no ERP e no catálogo.

async function rejectedFields(body: Record<string, unknown>) {
  const errors = await validate(plainToInstance(SetPromotionDto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((error) => error.property);
}

const body = {
  type: 'percent',
  value: 20,
  startsOn: '2026-11-01',
  endsOn: '2026-11-10',
};

function buildProduct(overrides: Partial<Product> = {}): Product {
  return Object.assign(new Product(), {
    id: 'a1b2c3d4-0000-4000-8000-000000000001',
    code: 'Y5ZQC',
    name: 'Caixinha de Som BT',
    category: 'Eletrônicos',
    basePrice: 10000,
    pixDiscountPercent: 0,
    stockQuantity: 3,
    imageUrl: 'http://localhost:9000/iconix-product-images/som.png',
    isFeatured: false,
    promotionType: 'percent',
    promotionValue: 20,
    promotionStartsOn: '2026-11-01',
    promotionEndsOn: '2026-11-10',
    ...overrides,
  });
}

const DURING = new Date('2026-11-05T12:00:00-03:00');
const AFTER = new Date('2026-11-11T09:00:00-03:00');
const BEFORE = new Date('2026-10-20T09:00:00-03:00');

describe('SetPromotionDto', () => {
  it('aceita % e valor fixo com as datas no formato AAAA-MM-DD', async () => {
    expect(await rejectedFields(body)).toEqual([]);
    expect(
      await rejectedFields({ ...body, type: 'fixed', value: 1550 }),
    ).toEqual([]);
  });

  it('recusa tipo desconhecido, valor não inteiro e data com hora', async () => {
    expect(
      await rejectedFields({
        ...body,
        type: 'brinde',
        value: 10.5,
        endsOn: '2026-11-10T10:00:00Z',
      }),
    ).toEqual(['type', 'value', 'endsOn']);
  });

  it('recusa data que não existe', async () => {
    expect(await rejectedFields({ ...body, startsOn: '2026-02-30' })).toEqual([
      'startsOn',
    ]);
  });
});

describe('preços em vigor nos DTOs', () => {
  it('catálogo: no período, R$ 80 com originalPrice 10000 e o fim da promoção', () => {
    expect(CatalogProductDto.fromProduct(buildProduct(), DURING)).toMatchObject(
      {
        basePrice: 8000,
        pixPrice: 8000,
        originalPrice: 10000,
        originalPixPrice: 10000,
        promotionEndsAt: '2026-11-11T02:59:59.999Z',
      },
    );
  });

  it('catálogo: depois do fim, R$ 100 sem originalPrice', () => {
    expect(CatalogProductDto.fromProduct(buildProduct(), AFTER)).toMatchObject({
      basePrice: 10000,
      pixPrice: 10000,
      originalPrice: null,
      originalPixPrice: null,
      promotionEndsAt: null,
    });
  });

  it('catálogo: não expõe a promoção gravada, só os preços', () => {
    const dto = CatalogProductDto.fromProduct(buildProduct(), DURING);
    for (const field of ['promotion', 'promotionType', 'promotionValue']) {
      expect(dto).not.toHaveProperty(field);
    }
  });

  it('ERP: preço em vigor, o normal e a promoção com a situação de hoje', () => {
    expect(
      ProductResponseDto.fromProduct(buildProduct(), 3, undefined, DURING),
    ).toMatchObject({
      basePrice: 8000,
      pixPrice: 8000,
      pixDiscountAmount: 0,
      originalPrice: 10000,
      promotion: {
        type: 'percent',
        value: 20,
        startsOn: '2026-11-01',
        endsOn: '2026-11-10',
        status: 'active',
      },
    });
  });

  it('ERP: promoção agendada aparece, mas o preço ainda é o normal', () => {
    expect(
      ProductResponseDto.fromProduct(buildProduct(), 3, undefined, BEFORE),
    ).toMatchObject({
      basePrice: 10000,
      originalPrice: null,
      promotionEndsAt: null,
      promotion: { status: 'scheduled' },
    });
  });

  it('ERP: sem promoção, promotion null', () => {
    const product = buildProduct({
      promotionType: null,
      promotionValue: null,
      promotionStartsOn: null,
      promotionEndsOn: null,
    });
    expect(
      ProductResponseDto.fromProduct(product, 3, undefined, DURING),
    ).toMatchObject({
      basePrice: 10000,
      originalPrice: null,
      promotion: null,
    });
  });
});
