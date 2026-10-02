import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductRegistrationPage } from './ProductRegistrationPage.js';

const { createProductMock } = vi.hoisted(() => ({
  createProductMock: vi.fn(),
}));

vi.mock('../../services/productsApi.js', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../services/productsApi.js')>();
  return { ...original, createProduct: createProductMock };
});

function renderPage() {
  render(
    <MemoryRouter>
      <ProductRegistrationPage />
    </MemoryRouter>,
  );
}

describe('ProductRegistrationPage', () => {
  beforeEach(() => {
    createProductMock.mockReset();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:preview'),
      revokeObjectURL: vi.fn(),
    });
  });

  it('submits the product fields using the backend contract', async () => {
    const user = userEvent.setup();
    createProductMock.mockResolvedValue({
      id: 'product-id',
      name: 'Café torrado',
      category: 'Alimentos',
      sellingPrice: 1990,
    });
    renderPage();

    await user.type(screen.getByLabelText('Nome do produto'), 'Café torrado');
    expect(screen.getByLabelText(/Código de barras/)).toBeDisabled();
    await user.selectOptions(screen.getByLabelText('Categoria'), 'Alimentos');
    await user.type(screen.getByLabelText('Preço de venda'), '19,90');
    await user.type(screen.getByLabelText(/Preço de custo/), '9,90');
    const image = new File(['image'], 'cafe.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText(/Selecionar imagem/), image);
    const submitButton = screen.getByRole('button', {
      name: 'Cadastrar produto',
    });
    fireEvent.submit(submitButton.closest('form')!);

    await waitFor(() => expect(createProductMock).toHaveBeenCalledOnce());
    const submittedData = createProductMock.mock.calls[0][0] as FormData;
    expect(submittedData.get('name')).toBe('Café torrado');
    expect(submittedData.has('barcode')).toBe(false);
    expect(submittedData.get('category')).toBe('Alimentos');
    expect(submittedData.get('sellingPrice')).toBe('1990');
    expect(submittedData.get('costPrice')).toBe('990');
    expect(submittedData.has('price')).toBe(false);
    expect(submittedData.get('image')).toBe(image);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Produto cadastrado com sucesso',
    );
  });

  it.each(['', '0,00'])('accepts an optional cost of "%s"', async (cost) => {
    const user = userEvent.setup();
    createProductMock.mockResolvedValue({ name: 'Café' });
    renderPage();
    await user.type(screen.getByLabelText('Nome do produto'), 'Café');
    await user.selectOptions(screen.getByLabelText('Categoria'), 'Alimentos');
    await user.type(screen.getByLabelText('Preço de venda'), '10,00');
    if (cost) await user.type(screen.getByLabelText(/Preço de custo/), cost);
    await user.upload(
      screen.getByLabelText(/Selecionar imagem/),
      new File(['image'], 'cafe.png', { type: 'image/png' }),
    );
    await user.click(screen.getByRole('button', { name: 'Cadastrar produto' }));
    await waitFor(() => expect(createProductMock).toHaveBeenCalledOnce());
    const data = createProductMock.mock.calls[0][0] as FormData;
    expect(data.get('costPrice')).toBe(cost ? '0' : null);
  });

  it('requires category and image before calling the API', async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Preço de venda'), {
      target: { value: '19,90' },
    });
    const form = screen
      .getByRole('button', { name: 'Cadastrar produto' })
      .closest('form')!;
    fireEvent.submit(form);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Selecione uma categoria',
    );
    fireEvent.change(screen.getByLabelText('Categoria'), {
      target: { value: 'Alimentos' },
    });
    fireEvent.submit(form);
    expect(screen.getByRole('alert')).toHaveTextContent('Selecione uma imagem');
    expect(createProductMock).not.toHaveBeenCalled();
  });

  it('rejects a negative cost before calling the API', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Preço de venda'), {
      target: { value: '19,90' },
    });
    fireEvent.change(screen.getByLabelText(/Preço de custo/), {
      target: { value: '-1,00' },
    });
    fireEvent.submit(
      screen
        .getByRole('button', { name: 'Cadastrar produto' })
        .closest('form')!,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'preço de custo válido',
    );
    expect(createProductMock).not.toHaveBeenCalled();
  });

  it('rejects unsupported image formats before submitting', () => {
    renderPage();

    const image = new File(['image'], 'produto.gif', { type: 'image/gif' });
    fireEvent.change(screen.getByLabelText(/Selecionar imagem/), {
      target: { files: [image] },
    });

    expect(screen.getByRole('alert')).toHaveTextContent('JPEG, PNG ou WebP');
    expect(createProductMock).not.toHaveBeenCalled();
  });
});
