import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../domain/product/product.types.js';
import { getDiscountPercent } from '../../domain/product/productBadge.js';
import { formatBarcode, formatSku } from '../../domain/product/productCodes.js';
import { BACKEND_BASE_PATH } from './backendApi.js';
import { fetchPriceHistory, getProductExtras } from './productExtrasApi.js';

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    name: 'Produto',
    category: 'Outros',
    sellingPrice: 1000,
    costPrice: 500,
    description: null,
    imageUrl: 'http://localhost:9000/foto.jpg',
    imageKey: 'foto.jpg',
    isActiveInCatalog: true,
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
    ...overrides,
  };
}

const PILHA = makeProduct({
  id: 'pilha',
  name: 'Pilha AA Alcalina 4un',
  category: 'Eletrônicos',
  sellingPrice: 1590,
  costPrice: 820,
});

// Resposta do NestJS para uma rota que ainda não existe.
function missingRoute(path: string) {
  return Response.json(
    { statusCode: 404, message: `Cannot GET ${path}`, error: 'Not Found' },
    { status: 404 },
  );
}

describe('campos extras provisórios', () => {
  it('a Pilha AA recebe o SKU #EL-012, o EAN, a marca e o detalhe do Figma', () => {
    const extras = getProductExtras(PILHA);

    expect(extras).toEqual({
      brand: 'PowerMax',
      variant: 'Longa Duração',
      sku: 'EL-012',
      barcode: '7891033481023',
      originalPrice: null,
      isBestSeller: false,
    });
    expect(formatSku(extras.sku)).toBe('#EL-012');
  });

  it('acha pelos nomes das duas telas, sem acento, maiúscula nem espaço a mais', () => {
    expect(getProductExtras(makeProduct({ name: 'Tricô Acolhedor' })).sku).toBe(
      'TR-108',
    );
    expect(
      getProductExtras(makeProduct({ name: 'Trico Acolhedor Tam M/G' })).sku,
    ).toBe('TR-108');
    expect(
      getProductExtras(makeProduct({ name: '  RELOGIO minimalista   couro ' }))
        .sku,
    ).toBe('AC-110');
    expect(
      getProductExtras(makeProduct({ name: 'Relógio Simples Minimalista' }))
        .sku,
    ).toBe('AC-110');
  });

  it('a Caixinha fica em promoção de R$ 119,90 pelo preço de venda real', () => {
    const caixinha = makeProduct({
      name: 'Caixinha de Som BT Portátil',
      sellingPrice: 9990,
    });
    const extras = getProductExtras(caixinha);

    expect(extras.originalPrice).toBe(11990);
    expect(
      getDiscountPercent(extras.originalPrice, caixinha.sellingPrice),
    ).toBe(17);
  });

  it('não vira promoção se o preço real passou do preço "de" do exemplo', () => {
    const caixinha = makeProduct({
      name: 'Caixinha de Som BT',
      sellingPrice: 12990,
    });

    expect(getProductExtras(caixinha).originalPrice).toBeNull();
  });

  it('produto fora do Figma recebe sempre o mesmo SKU e o EAN "—"', () => {
    const caneta = makeProduct({ name: 'Caneta Azul', category: 'Papelaria' });

    const first = getProductExtras(caneta);
    const again = getProductExtras({ ...caneta });

    expect(first).toEqual(again);
    expect(first.sku).toMatch(/^PA-\d{3}$/);
    expect(formatBarcode(first.barcode)).toBe('—');
    expect(first).toMatchObject({
      brand: null,
      variant: null,
      originalPrice: null,
      isBestSeller: false,
    });
  });

  it('o campo que o backend mandar vale no lugar do provisório, mesmo null', () => {
    const fromBackend = {
      ...PILHA,
      sku: 'PIL-001',
      brand: null,
    } as Product;

    const extras = getProductExtras(fromBackend);

    expect(extras.sku).toBe('PIL-001');
    expect(extras.brand).toBeNull();
    // O que o backend ainda não mandou continua vindo do exemplo.
    expect(extras.barcode).toBe('7891033481023');
  });

  it('SKU e Mais Vendido null do backend ficam no provisório', () => {
    const fromBackend = {
      ...PILHA,
      sku: null,
      isBestSeller: null,
    } as Product;

    const extras = getProductExtras(fromBackend);

    expect(extras.sku).toBe('EL-012');
    expect(extras.isBestSeller).toBe(false);
    expect(formatSku(extras.sku)).toBe('#EL-012');
  });
});

describe('histórico de preço', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('usa a rota do backend quando ela existe, do mais antigo ao atual', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json([
        {
          sellingPrice: 1590,
          costPrice: 820,
          changedAt: '2026-09-01T10:00:00Z',
        },
        { sellingPrice: 1490, changedAt: '2026-08-01T10:00:00Z' },
      ]),
    );

    await expect(fetchPriceHistory(PILHA)).resolves.toEqual([
      {
        sellingPrice: 1490,
        costPrice: null,
        changedAt: '2026-08-01T10:00:00Z',
      },
      { sellingPrice: 1590, costPrice: 820, changedAt: '2026-09-01T10:00:00Z' },
    ]);
    expect(fetchSpy.mock.calls[0][0]).toBe(
      `${BACKEND_BASE_PATH}/api/v1/products/pilha/price-history`,
    );
  });

  it('sem a rota, usa o histórico do exemplo e termina no preço real', async () => {
    // Os preços do exemplo são de 120 e 60 dias atrás, antes do atual.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-05T12:00:00'));
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      missingRoute('/api/v1/products/pilha/price-history'),
    );

    const history = await fetchPriceHistory(PILHA);

    expect(history.map((entry) => entry.sellingPrice)).toEqual([
      1390, 1490, 1590,
    ]);
    expect(history.at(-1)).toEqual({
      sellingPrice: 1590,
      costPrice: 820,
      changedAt: PILHA.updatedAt,
    });
  });

  it('sem a rota, produto fora do Figma tem só o preço atual', async () => {
    const caneta = makeProduct({ name: 'Caneta Azul' });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      missingRoute(`/api/v1/products/${caneta.id}/price-history`),
    );

    await expect(fetchPriceHistory(caneta)).resolves.toEqual([
      { sellingPrice: 1000, costPrice: 500, changedAt: caneta.updatedAt },
    ]);
  });

  it('produto excluído (404 do produto) continua sendo erro', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json(
        { statusCode: 404, message: 'Produto não encontrado' },
        { status: 404 },
      ),
    );

    await expect(fetchPriceHistory(PILHA)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('a falta de conexão continua sendo erro', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('Failed to fetch'),
    );

    await expect(fetchPriceHistory(PILHA)).rejects.toBeInstanceOf(TypeError);
  });
});
