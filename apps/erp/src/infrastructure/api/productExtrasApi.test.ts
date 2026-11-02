import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../domain/product/product.types.js';
import { getDiscountPercent } from '../../domain/product/productBadge.js';
import { BACKEND_BASE_PATH } from './backendApi.js';
import { fetchPriceHistory, getProductExtras } from './productExtrasApi.js';

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    name: 'Produto',
    category: 'Outros',
    cashPrice: 1000,
    cardPrice: 1100,
    costPrice: 500,
    minStock: 0,
    description: null,
    imageUrl: 'http://localhost:9000/foto.jpg',
    code: 'K7P2Q',
    barcode: null,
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
  cashPrice: 1590,
  costPrice: 820,
  minStock: 0,
});

// Resposta do NestJS para uma rota que ainda não existe.
function missingRoute(path: string) {
  return Response.json(
    { statusCode: 404, message: `Cannot GET ${path}`, error: 'Not Found' },
    { status: 404 },
  );
}

describe('campos extras provisórios', () => {
  it('a Pilha AA recebe a marca e o detalhe do Figma', () => {
    expect(getProductExtras(PILHA)).toEqual({
      brand: 'PowerMax',
      variant: 'Longa Duração',
      originalPrice: null,
      isBestSeller: false,
    });
  });

  it('acha pelos nomes das duas telas, sem acento, maiúscula nem espaço a mais', () => {
    expect(
      getProductExtras(makeProduct({ name: 'Tricô Acolhedor' })).brand,
    ).toBe('Malhas Sul');
    expect(
      getProductExtras(makeProduct({ name: 'Trico Acolhedor Tam M/G' })).brand,
    ).toBe('Malhas Sul');
    expect(
      getProductExtras(makeProduct({ name: '  RELOGIO minimalista   couro ' }))
        .brand,
    ).toBe('Nordic Studio');
    expect(
      getProductExtras(makeProduct({ name: 'Relógio Simples Minimalista' }))
        .brand,
    ).toBe('Nordic Studio');
  });

  it('a Caixinha fica em promoção de R$ 119,90 pelo preço à vista real', () => {
    const caixinha = makeProduct({
      name: 'Caixinha de Som BT Portátil',
      cashPrice: 9990,
    });
    const extras = getProductExtras(caixinha);

    expect(extras.originalPrice).toBe(11990);
    expect(getDiscountPercent(extras.originalPrice, caixinha.cashPrice)).toBe(
      17,
    );
  });

  it('não vira promoção se o preço real passou do preço "de" do exemplo', () => {
    const caixinha = makeProduct({
      name: 'Caixinha de Som BT',
      cashPrice: 12990,
    });

    expect(getProductExtras(caixinha).originalPrice).toBeNull();
  });

  it('produto fora do Figma fica sem marca, detalhe nem promoção', () => {
    const caneta = makeProduct({ name: 'Caneta Azul', category: 'Papelaria' });

    expect(getProductExtras(caneta)).toEqual({
      brand: null,
      variant: null,
      originalPrice: null,
      isBestSeller: false,
    });
  });

  it('o campo que o backend mandar vale no lugar do provisório, mesmo null', () => {
    const fromBackend = {
      ...PILHA,
      brand: null,
    } as Product;

    const extras = getProductExtras(fromBackend);

    expect(extras.brand).toBeNull();
    // O que o backend ainda não mandou continua vindo do exemplo.
    expect(extras.variant).toBe('Longa Duração');
  });

  it('Mais Vendido null do backend fica no provisório', () => {
    const fromBackend = { ...PILHA, isBestSeller: null } as unknown as Product;

    expect(getProductExtras(fromBackend).isBestSeller).toBe(false);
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
          cashPrice: 1590,
          costPrice: 820,
          changedAt: '2026-09-01T10:00:00Z',
        },
        { cashPrice: 1490, changedAt: '2026-08-01T10:00:00Z' },
      ]),
    );

    await expect(fetchPriceHistory(PILHA)).resolves.toEqual([
      {
        cashPrice: 1490,
        costPrice: null,
        changedAt: '2026-08-01T10:00:00Z',
      },
      { cashPrice: 1590, costPrice: 820, changedAt: '2026-09-01T10:00:00Z' },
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

    expect(history.map((entry) => entry.cashPrice)).toEqual([1390, 1490, 1590]);
    expect(history.at(-1)).toEqual({
      cashPrice: 1590,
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
      { cashPrice: 1000, costPrice: 500, changedAt: caneta.updatedAt },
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
