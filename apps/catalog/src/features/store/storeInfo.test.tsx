import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { getRequestedUrls, mockBackend } from '../../test/mockBackend.js';
import { TEST_STORE_INFO } from '../../test/storeInfoFixture.js';
import { CartProvider } from '../cart/CartProvider.js';
import { ProductShowcase } from '../products/components/ProductShowcase/ProductShowcase.js';
import type { CatalogProduct } from '../products/types.js';
import { STORE_PATH } from './api/storeApi.js';

// Dados da loja vindos de GET /api/v1/store (#214), vistos na vitrine sem
// filtro: a faixa "Loja Aberta/Fechada" e o card de garantia.
const product: CatalogProduct = {
  isAvailable: true,
  id: '00000000-0000-4000-8000-000000000001',
  code: 'Y5ZQC',
  name: 'Caixinha de Som BT',
  category: 'Eletrônicos',
  collection: null,
  highlights: [],
  images: [],
  pixPrice: 9990,
  basePrice: 10989,
  description: null,
  imageUrl: null,
};

function renderShowcase() {
  const router = createMemoryRouter(
    [{ path: '/', element: <ProductShowcase /> }],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={router} />, { wrapper: CartProvider });
}

function storeRequests(fetchSpy: ReturnType<typeof mockBackend>) {
  return getRequestedUrls(fetchSpy).filter((url) => url.endsWith(STORE_PATH));
}

describe('dados da loja no catálogo', () => {
  it('em expediente: "Loja Aberta" e o fechamento de hoje', async () => {
    mockBackend({
      products: [product],
      store: { ...TEST_STORE_INFO, isOpen: true, todayClosesAt: '18:30' },
    });

    renderShowcase();

    expect(await screen.findByText('Loja Aberta')).toBeInTheDocument();
    expect(screen.getByText('Hoje até 18h30')).toBeInTheDocument();
    expect(screen.queryByText('Loja Fechada')).not.toBeInTheDocument();
  });

  it('fora do expediente: "Loja Fechada", sem o "Hoje até"', async () => {
    mockBackend({
      products: [product],
      store: { ...TEST_STORE_INFO, isOpen: false },
    });

    renderShowcase();

    expect(await screen.findByText('Loja Fechada')).toBeInTheDocument();
    expect(screen.queryByText('Loja Aberta')).not.toBeInTheDocument();
    expect(screen.queryByText(/Hoje até/)).not.toBeInTheDocument();
  });

  it('campo alterado na loja: o catálogo mostra o novo texto', async () => {
    mockBackend({
      products: [product],
      store: {
        ...TEST_STORE_INFO,
        warrantyTitle: 'Garantia de 90 dias',
        warrantyExchangePolicy: 'Troca direto com a loja.',
      },
    });

    renderShowcase();

    const warranty = await screen.findByRole('complementary', {
      name: 'Garantia de 90 dias',
    });
    expect(warranty).toHaveTextContent('Troca direto com a loja.');
    expect(screen.queryByText(/30 dias/)).not.toBeInTheDocument();
  });

  it('faixa e garantia dividem uma leitura só da loja', async () => {
    const fetchSpy = mockBackend({ products: [product] });

    renderShowcase();

    await screen.findByText('Loja Aberta');
    await screen.findByRole('complementary', { name: 'Garantia Loja ES' });
    expect(storeRequests(fetchSpy)).toHaveLength(1);
  });

  it('API da loja falha: os produtos aparecem, sem texto de exemplo da loja', async () => {
    mockBackend({
      products: [product],
      store: new TypeError('Failed to fetch'),
    });

    renderShowcase();

    expect(
      await screen.findByRole('heading', { name: 'Caixinha de Som BT' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Loja Aberta|Loja Fechada/)).toBeNull();
    expect(screen.queryByText(/Hoje até/)).toBeNull();
    expect(screen.queryByText(/Garantia/)).toBeNull();
  });

  it('carregando: nada da loja aparece enquanto a resposta não chega', async () => {
    const fetchSpy = mockBackend({ products: [product] });
    const fallback = fetchSpy.getMockImplementation()!;
    fetchSpy.mockImplementation((input, init) =>
      String(input).endsWith(STORE_PATH)
        ? new Promise<Response>(() => {})
        : fallback(input, init),
    );

    renderShowcase();

    expect(
      await screen.findByRole('heading', { name: 'Caixinha de Som BT' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Loja Aberta|Loja Fechada/)).toBeNull();
    expect(screen.queryByText(/Garantia/)).toBeNull();
  });

  it('garantia escondida pela loja (null): o card não aparece', async () => {
    mockBackend({
      products: [product],
      store: { ...TEST_STORE_INFO, warrantyTitle: null },
    });

    renderShowcase();

    expect(await screen.findByText('Loja Aberta')).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).toBeNull();
  });
});
