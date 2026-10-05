import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createProduct } from '../../../infrastructure/api/productApi.js';
import { ProductModal } from './ProductModal.js';

vi.mock('../../../infrastructure/api/productApi.js', () => ({
  createProduct: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(createProduct)
    .mockReset()
    .mockResolvedValue({} as never);
  // O ambiente de teste não gera URL para a prévia de um File do jsdom.
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
});

function renderModal() {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  const view = render(<ProductModal onClose={onClose} onSuccess={onSuccess} />);
  return { user: userEvent.setup(), onClose, onSuccess, ...view };
}

async function fillRequiredFields(
  user: ReturnType<typeof userEvent.setup>,
  container: HTMLElement,
) {
  await user.type(screen.getByLabelText(/Nome/), 'Café');
  await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
  const fileInput =
    container.querySelector<HTMLInputElement>('input[type="file"]')!;
  await user.upload(
    fileInput,
    new File(['foto'], 'cafe.png', { type: 'image/png' }),
  );
}

describe('ProductModal — preço no celular', () => {
  it('abre o teclado numérico com vírgula nos campos de preço', () => {
    renderModal();

    for (const label of [/Preço de venda/, /Preço de custo/]) {
      const input = screen.getByLabelText(label);
      expect(input).toHaveAttribute('inputmode', 'decimal');
      // type="number" no celular recusa a vírgula dos centavos.
      expect(input).toHaveAttribute('type', 'text');
    }
  });

  it('envia em centavos o preço digitado com vírgula ou ponto', async () => {
    const { user, container, onSuccess } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço de venda/), '1.234,56');
    await user.type(screen.getByLabelText(/Preço de custo/), '19.90');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ sellingPrice: 123456, costPrice: 1990 }),
    );
    expect(onSuccess).toHaveBeenCalled();
  });

  it('recusa preço de custo inválido antes de enviar', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço de venda/), '19,90');
    await user.type(screen.getByLabelText(/Preço de custo/), '12abc');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(
      screen.getByText('Informe um preço de custo válido'),
    ).toBeInTheDocument();
    expect(createProduct).not.toHaveBeenCalled();
  });
});
