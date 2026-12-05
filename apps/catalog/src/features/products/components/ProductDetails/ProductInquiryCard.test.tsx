import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockBackend } from '../../../../test/mockBackend.js';
import { CartProvider } from '../../../cart/CartProvider.js';
import type { CatalogProduct } from '../../types.js';
import { ProductDetails } from './ProductDetails.js';

// Os nomes são os das telas do Figma; o código (RL-065 e EL-099) é o que o
// backend manda no produto. A promoção da Caixinha vem nos campos que o
// backend manda (originalPrice, originalPixPrice e promotionEndsAt).
const watch: CatalogProduct = {
  isAvailable: true,
  id: '6d9b1c2e-3f4a-4b5c-8d6e-7f8091a2b3c4',
  code: 'RL-065',
  name: 'Relógio Simples',
  category: 'Outros',
  collection: null,
  highlights: [],
  pixPrice: 6500,
  basePrice: 7150,
  description: null,
  imageUrl: 'https://cdn.test/relogio.jpg',
  images: [],
};

const speaker: CatalogProduct = {
  isAvailable: true,
  id: '3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f',
  code: 'EL-099',
  name: 'Caixinha de Som BT',
  category: 'Eletrônicos',
  collection: null,
  highlights: [],
  pixPrice: 9990,
  basePrice: 10989,
  description: null,
  imageUrl: 'https://cdn.test/caixinha.jpg',
  images: [],
};

const WATCH_MESSAGE =
  'Olá, Loja ES! Gostaria de tirar dúvidas sobre o produto: Relógio Simples (Ref: #RL-065).';

const ANDROID_PHONE_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

function setClipboard(value: unknown) {
  Object.defineProperty(navigator, 'clipboard', {
    value,
    configurable: true,
  });
}

// Dados da loja (horário de atendimento) de GET /api/v1/store.
beforeEach(() => {
  mockBackend();
});

afterEach(() => {
  setClipboard(undefined);
});

function renderProductDetails(product: CatalogProduct) {
  const router = createMemoryRouter(
    [
      {
        path: '/produtos/:productId',
        element: <ProductDetails product={product} />,
      },
    ],
    { initialEntries: [`/produtos/${product.id}`] },
  );
  // A página do produto tem o "Adicionar ao carrinho", que usa o carrinho.
  render(<RouterProvider router={router} />, { wrapper: CartProvider });
}

async function openStartChatSheet(user: ReturnType<typeof userEvent.setup>) {
  const openButton = screen.getByRole('button', {
    name: 'Falar sobre este produto',
  });
  await user.click(openButton);
  return {
    openButton,
    sheet: screen.getByRole('dialog', { name: 'Iniciar Atendimento' }),
  };
}

describe('ProductInquiryCard', () => {
  it('shows the start of the same message in the card of a regular product', () => {
    renderProductDetails(watch);

    // A folha fechada também está no HTML: a prévia é a que fica num <p>.
    expect(
      screen.getByText(WATCH_MESSAGE, { selector: 'p > q' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Copiar referência (#RL-065)' }),
    ).toBeInTheDocument();
  });

  it('opens "Iniciar Atendimento" with the ready message and the service hours', async () => {
    const user = userEvent.setup();
    renderProductDetails(watch);

    const { sheet } = await openStartChatSheet(user);

    expect(within(sheet).getByText(WATCH_MESSAGE)).toBeInTheDocument();
    expect(
      await within(sheet).findByText(
        'Horário de atendimento: Segunda a Sábado das 09h às 18h',
      ),
    ).toBeInTheDocument();
    // O foco vai para o primeiro controle da folha.
    expect(within(sheet).getByRole('button', { name: 'Fechar' })).toHaveFocus();
  });

  it('opens the chat with the store and the message on a phone, with a fallback link', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      ANDROID_PHONE_USER_AGENT,
    );
    // O jsdom não abre abas; aqui só importa o endereço.
    const openWindow = vi.spyOn(window, 'open').mockReturnValue(null);
    renderProductDetails(watch);
    const { sheet } = await openStartChatSheet(user);

    await user.click(
      within(sheet).getByRole('button', { name: 'Enviar Mensagem' }),
    );

    const whatsAppUrl = `https://wa.me/5511973270076?text=${encodeURIComponent(WATCH_MESSAGE)}`;
    expect(openWindow).toHaveBeenCalledWith(
      whatsAppUrl,
      '_blank',
      'noopener,noreferrer',
    );
    expect(
      within(sheet).getByText(
        'Abrimos o WhatsApp com a sua mensagem. É só tocar em enviar.',
      ),
    ).toHaveAttribute('role', 'status');
    expect(
      within(sheet).getByRole('link', { name: 'Abrir o WhatsApp' }),
    ).toHaveAttribute('href', whatsAppUrl);
  });

  it.each([
    ['the X', 'x'],
    ['a tap outside', 'outside'],
    ['Esc', 'escape'],
  ])(
    'closes on %s and gives the focus back to the button that opened it',
    async (_, action) => {
      const user = userEvent.setup();
      renderProductDetails(watch);
      const { openButton, sheet } = await openStartChatSheet(user);

      if (action === 'x') {
        await user.click(within(sheet).getByRole('button', { name: 'Fechar' }));
      } else if (action === 'outside') {
        // O fundo escurecido faz parte do próprio <dialog>.
        await user.click(sheet);
      } else {
        await user.keyboard('{Escape}');
      }

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(openButton).toHaveFocus();
    },
  );

  it('copies the product reference from the sheet and says "Referência copiada"', async () => {
    const user = userEvent.setup();
    renderProductDetails(watch);
    const { sheet } = await openStartChatSheet(user);
    // Depois do setup(), que instala uma área de transferência falsa.
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });

    await user.click(
      within(sheet).getByRole('button', {
        name: 'Copiar referência do produto',
      }),
    );

    expect(writeText).toHaveBeenCalledWith('#RL-065');
    expect(
      within(sheet).getByText('Referência copiada', { selector: 'span' }),
    ).toHaveAttribute('role', 'status');
  });

  it('shows the "Atendimento Imediato" card of a product on sale', async () => {
    const user = userEvent.setup();
    renderProductDetails({
      ...speaker,
      originalPrice: 13189,
      originalPixPrice: 11990,
      promotionEndsAt: '2026-11-21T02:59:59.999Z',
    });

    expect(
      screen.getByRole('heading', { name: 'Atendimento Imediato Loja ES' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('"Caixinha de Som BT (Ref: #EL-099)"'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Copiar código #EL-099' }),
    ).toBeInTheDocument();

    const { sheet } = await openStartChatSheet(user);

    expect(
      within(sheet).getByText(
        'Olá, Loja ES! Gostaria de tirar dúvidas sobre o produto: Caixinha de Som BT (Ref: #EL-099).',
      ),
    ).toBeInTheDocument();
  });
});
