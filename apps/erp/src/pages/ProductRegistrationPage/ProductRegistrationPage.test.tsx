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
      barcode: '7891234567890',
      category: null,
      price: 1990,
    });
    renderPage();

    await user.type(screen.getByLabelText('Nome do produto'), 'Café torrado');
    await user.type(screen.getByLabelText('Código de barras'), '7891234567890');
    await user.type(screen.getByLabelText('Preço de venda'), '19,90');
    const submitButton = screen.getByRole('button', {
      name: 'Cadastrar produto',
    });
    fireEvent.submit(submitButton.closest('form')!);

    await waitFor(() => expect(createProductMock).toHaveBeenCalledOnce());
    const submittedData = createProductMock.mock.calls[0][0] as FormData;
    expect(submittedData.get('name')).toBe('Café torrado');
    expect(submittedData.get('barcode')).toBe('7891234567890');
    expect(submittedData.get('category')).toBeNull();
    expect(submittedData.get('price')).toBe('1990');
    expect(submittedData.has('image')).toBe(false);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Produto cadastrado com sucesso',
    );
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
