import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  Product,
  ProductPromotion,
} from '../../../domain/product/product.types.js';
import {
  PROMOTION_FIXED_MESSAGE,
  PROMOTION_PERIOD_MESSAGE,
} from '../../../domain/product/promotion.js';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import {
  endProductPromotion,
  setProductPromotion,
} from '../../../infrastructure/api/productApi.js';
import { PromotionFields } from './PromotionFields.js';

vi.mock('../../../infrastructure/api/productApi.js', () => ({
  setProductPromotion: vi.fn(),
  endProductPromotion: vi.fn(),
}));

const ACTIVE: ProductPromotion = {
  type: 'percent',
  value: 20,
  startsOn: '2026-11-18',
  endsOn: '2026-11-20',
  status: 'active',
};

// Produto de R$ 100, sem desconto no Pix.
function product(changes: Partial<Product> = {}): Product {
  return {
    id: 'f3b0c7a2-0000-4000-8000-000000000001',
    code: 'K7P2Q',
    name: 'Caixinha de Som',
    category: 'Eletrônicos',
    subcategoryId: null,
    subcategory: null,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
    basePrice: 10000,
    pixDiscountPercent: 0,
    pixDiscountAmount: 0,
    pixPrice: 10000,
    originalPrice: null,
    originalPixPrice: null,
    promotionEndsAt: null,
    promotion: null,
    costPrice: 0,
    minStock: 0,
    description: null,
    barcode: null,
    imageUrl: '',
    imageKey: '',
    images: [],
    isActiveInCatalog: true,
    isFeatured: false,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    ...changes,
  };
}

// O produto em promoção como o backend devolve: R$ 80 em vigor.
const IN_PROMOTION = product({
  basePrice: 8000,
  pixPrice: 8000,
  originalPrice: 10000,
  originalPixPrice: 10000,
  promotionEndsAt: '2026-11-21T02:59:59.999Z',
  promotion: ACTIVE,
});

beforeEach(() => {
  vi.mocked(setProductPromotion).mockReset();
  vi.mocked(endProductPromotion).mockReset();
});

function renderBlock(target: Product = product()) {
  const onChange = vi.fn();
  render(<PromotionFields product={target} onChange={onChange} />);
  return { user: userEvent.setup(), onChange };
}

async function fillPromotion(
  user: ReturnType<typeof userEvent.setup>,
  {
    value,
    startsOn,
    endsOn,
  }: { value: string; startsOn: string; endsOn: string },
) {
  await user.type(screen.getByLabelText('Desconto'), value);
  const start = screen.getByLabelText('Início');
  await user.clear(start);
  await user.type(start, startsOn);
  await user.type(screen.getByLabelText('Fim'), endsOn);
}

describe('bloco Promoção do produto', () => {
  it('20% de hoje até sexta: mostra a prévia e envia a promoção', async () => {
    vi.mocked(setProductPromotion).mockResolvedValue(IN_PROMOTION);
    const { user, onChange } = renderBlock();

    await fillPromotion(user, {
      value: '20',
      startsOn: '2026-11-18',
      endsOn: '2026-11-20',
    });
    // No Pix e no cartão, sem desconto do Pix.
    expect(
      screen.getAllByText('R$ 80,00', { selector: 'strong' }),
    ).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Salvar promoção' }));

    expect(setProductPromotion).toHaveBeenCalledWith(IN_PROMOTION.id, {
      type: 'percent',
      value: 20,
      startsOn: '2026-11-18',
      endsOn: '2026-11-20',
    });
    expect(onChange).toHaveBeenCalledOnce();
    expect(await screen.findByText('Vigente até 20/11')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Promoção salva.');
  });

  it('desconto em R$ vai em centavos', async () => {
    vi.mocked(setProductPromotion).mockResolvedValue(IN_PROMOTION);
    const { user } = renderBlock();

    await user.click(screen.getByRole('radio', { name: 'Em R$' }));
    await fillPromotion(user, {
      value: '15,50',
      startsOn: '2026-11-18',
      endsOn: '2026-11-18',
    });
    await user.click(screen.getByRole('button', { name: 'Salvar promoção' }));

    expect(setProductPromotion).toHaveBeenCalledWith(
      IN_PROMOTION.id,
      expect.objectContaining({ type: 'fixed', value: 1550 }),
    );
  });

  it('"Encerrar promoção" volta ao preço normal e avisa a lista', async () => {
    vi.mocked(endProductPromotion).mockResolvedValue(product());
    const { user, onChange } = renderBlock(IN_PROMOTION);

    // Abre com a promoção vigente e o preço normal na prévia.
    expect(screen.getByLabelText('Desconto')).toHaveValue('20');
    await user.click(screen.getByRole('button', { name: 'Encerrar promoção' }));

    expect(endProductPromotion).toHaveBeenCalledWith(IN_PROMOTION.id);
    expect(onChange).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Promoção encerrada. O produto voltou ao preço normal.',
    );
    expect(
      screen.queryByRole('button', { name: 'Encerrar promoção' }),
    ).toBeNull();
  });

  it('fim antes do início: erro no campo e nada enviado', async () => {
    const { user } = renderBlock();

    await fillPromotion(user, {
      value: '20',
      startsOn: '2026-11-20',
      endsOn: '2026-11-18',
    });
    await user.click(screen.getByRole('button', { name: 'Salvar promoção' }));

    const end = screen.getByLabelText('Fim');
    expect(end).toHaveAccessibleDescription(PROMOTION_PERIOD_MESSAGE);
    expect(end).toHaveFocus();
    expect(setProductPromotion).not.toHaveBeenCalled();
  });

  it('desconto fixo maior que o preço: erro no campo e nada enviado', async () => {
    const { user } = renderBlock();

    await user.click(screen.getByRole('radio', { name: 'Em R$' }));
    await fillPromotion(user, {
      value: '150,00',
      startsOn: '2026-11-18',
      endsOn: '2026-11-20',
    });
    await user.click(screen.getByRole('button', { name: 'Salvar promoção' }));

    expect(screen.getByLabelText('Desconto')).toHaveAccessibleDescription(
      PROMOTION_FIXED_MESSAGE,
    );
    expect(setProductPromotion).not.toHaveBeenCalled();
  });

  it('a recusa do backend aparece no campo que ela cita', async () => {
    vi.mocked(setProductPromotion).mockRejectedValue(
      new BackendRequestError(400, '/promotion', PROMOTION_FIXED_MESSAGE),
    );
    const { user, onChange } = renderBlock();

    await fillPromotion(user, {
      value: '20',
      startsOn: '2026-11-18',
      endsOn: '2026-11-20',
    });
    await user.click(screen.getByRole('button', { name: 'Salvar promoção' }));

    expect(
      await screen.findByText(PROMOTION_FIXED_MESSAGE),
    ).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('Enter num campo salva a promoção, e não o formulário do produto', async () => {
    vi.mocked(setProductPromotion).mockResolvedValue(IN_PROMOTION);
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <PromotionFields product={product()} />
      </form>,
    );
    const user = userEvent.setup();

    await fillPromotion(user, {
      value: '20',
      startsOn: '2026-11-18',
      endsOn: '2026-11-20',
    });
    await user.type(screen.getByLabelText('Desconto'), '{Enter}');

    expect(setProductPromotion).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
