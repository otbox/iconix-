import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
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

// Gatilho mínimo, como o "Novo Produto" da página: abre e fecha o formulário.
function ModalWithTrigger() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir formulário
      </button>
      {open && (
        <ProductModal onClose={() => setOpen(false)} onSuccess={() => {}} />
      )}
    </>
  );
}

describe('ProductModal — foco e erros', () => {
  it('recebe o foco ao abrir e devolve ao botão que o abriu ao fechar', async () => {
    const user = userEvent.setup();
    render(<ModalWithTrigger />);
    const trigger = screen.getByRole('button', { name: 'Abrir formulário' });

    await user.click(trigger);

    expect(screen.getByRole('dialog', { name: 'Novo Produto' })).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('mantém o Tab dentro do formulário, sem chegar à página atrás dele', async () => {
    const user = userEvent.setup();
    render(<ModalWithTrigger />);
    await user.click(screen.getByRole('button', { name: 'Abrir formulário' }));
    const dialog = screen.getByRole('dialog', { name: 'Novo Produto' });
    const save = screen.getByRole('button', { name: /Salvar produto/ });

    // Logo depois de abrir, o foco está no próprio diálogo.
    await user.tab({ shift: true });
    expect(save).toHaveFocus();

    await user.tab();
    expect(screen.getByRole('button', { name: 'Fechar' })).toHaveFocus();

    await user.tab({ shift: true });
    expect(save).toHaveFocus();
    expect(dialog).toContainElement(save);
  });

  it('leva o foco ao botão da imagem quando só a foto falta', async () => {
    const { user } = renderModal();
    await user.type(screen.getByLabelText(/Nome/), 'Café');
    await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
    await user.type(screen.getByLabelText(/Preço de venda/), '19,90');
    await user.type(screen.getByLabelText(/Descrição/), 'Torra média');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(
      screen.getByRole('button', { name: 'Selecionar imagem' }),
    ).toHaveFocus();
    expect(screen.getByText('Imagem é obrigatória')).toBeInTheDocument();
    expect(createProduct).not.toHaveBeenCalled();
  });

  it('leva o foco ao primeiro campo com erro, na ordem da tela', async () => {
    const { user, container } = renderModal();
    const fileInput =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    await user.upload(
      fileInput,
      new File(['foto'], 'cafe.png', { type: 'image/png' }),
    );

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    // Nome, categoria e preço estão vazios; o nome vem primeiro na tela.
    expect(screen.getByLabelText(/Nome/)).toHaveFocus();
  });

  it('anuncia o erro do backend e rola a tela até ele', async () => {
    vi.mocked(createProduct).mockRejectedValue(new Error('500'));
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
    const { user, container, onSuccess } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço de venda/), '19,90');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Erro ao cadastrar produto');
    expect(scrollIntoView.mock.contexts).toContain(alert);
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
