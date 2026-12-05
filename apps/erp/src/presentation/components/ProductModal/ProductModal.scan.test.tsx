import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import { fetchCategories } from '../../../infrastructure/api/categoryApi.js';
import { createProduct } from '../../../infrastructure/api/productApi.js';
import { simulateBarcodeScan } from '../../hooks/simulateBarcodeScan.js';
import { ProductModal } from './ProductModal.js';
import { prepareProductImage } from './productImage.js';

vi.mock('../../../infrastructure/api/productApi.js', () => ({
  createProduct: vi.fn(),
}));

vi.mock('../../../infrastructure/api/categoryApi.js', () => ({
  // Lista com subcategorias, do campo de subcategoria: nenhuma aqui.
  fetchCategoryList: vi.fn(async () => []),
  fetchCategories: vi.fn(),
  createCategory: vi.fn(),
}));

// O jsdom não decodifica imagens: a foto passa como veio.
vi.mock('./productImage.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./productImage.js')>()),
  prepareProductImage: vi.fn(),
}));

// O produto A, dono do código 7891033481026.
const PRODUCT_A: Product = {
  id: 'produto-a',
  name: 'Pilha AA Alcalina 4un',
  category: 'Eletro',
  subcategoryId: null,
  subcategory: null,
  basePrice: 1390,
  pixDiscountPercent: 7.19,
  pixDiscountAmount: 100,
  pixPrice: 1290,
  costPrice: 700,
  minStock: 0,
  description: null,
  imageUrl: 'https://fotos.example/pilha.jpg',
  code: 'K7P2Q',
  barcode: '7891033481026',
  imageKey: 'products/pilha.jpg',
  images: [],
  isActiveInCatalog: true,
  isFeatured: false,
  brand: null,
  variant: null,
  collection: null,
  highlights: [],
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-01T10:00:00.000Z',
};
const CODE_OF_A = '7891033481026';
// EAN-8 válido que nenhum produto tem.
const NEW_CODE = '96385074';
// Verificador errado: a leitura saiu com um dígito trocado.
const MISREAD_CODE = '7891033481024';

beforeEach(() => {
  vi.mocked(fetchCategories)
    .mockReset()
    .mockResolvedValue(['Alimentos', 'Bebidas']);
  vi.mocked(createProduct)
    .mockReset()
    .mockResolvedValue({} as never);
  vi.mocked(prepareProductImage)
    .mockReset()
    .mockImplementation(async (file) => file);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

async function renderModal() {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  const onOpenProduct = vi.fn();
  const view = render(
    <ProductModal
      existingProducts={[PRODUCT_A]}
      onClose={onClose}
      onSuccess={onSuccess}
      onOpenProduct={onOpenProduct}
    />,
  );
  // No runner da CI, as categorias passam de 1 s para chegar.
  await screen.findByRole('option', { name: 'Bebidas' }, { timeout: 5000 });
  return {
    user: userEvent.setup(),
    onClose,
    onSuccess,
    onOpenProduct,
    ...view,
  };
}

// O leitor USB "digita" os dígitos bem rápido e um Enter no elemento em
// foco, com o relógio controlado pelo teste.
const scan = (code: string) => simulateBarcodeScan(code);

function getBarcode() {
  return screen.getByLabelText('Código de barras (EAN)');
}

function getSave() {
  return screen.getByRole('button', { name: /Salvar produto/ });
}

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  container: HTMLElement,
) {
  await user.type(screen.getByLabelText(/Nome/), 'Café');
  await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
  await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
  await user.upload(
    container.querySelector<HTMLInputElement>(
      'input[type="file"]:not([capture])',
    )!,
    new File(['foto'], 'cafe.png', { type: 'image/png' }),
  );
  // Com a foto ainda em preparo, o "Salvar" fica desabilitado: o teste
  // espera ela ficar pronta, por mais lento que seja o runner.
  await screen.findByText('Foto pronta.', {}, { timeout: 5000 });
}

describe('ProductModal — leitura do código de barras', () => {
  it('com o foco no Nome, o código novo vai para o campo de código e nome e preço não mudam', async () => {
    const { user } = await renderModal();
    const name = screen.getByLabelText(/Nome/);
    const basePrice = screen.getByLabelText(/Preço no cartão/);
    await user.type(basePrice, '19,90');
    await user.type(name, 'Café');

    scan(NEW_CODE);

    expect(getBarcode()).toHaveValue(NEW_CODE);
    expect(name).toHaveValue('Café');
    expect(basePrice).toHaveValue('19,90');
    expect(name).toHaveFocus();
    // O leitor de tela ouve a leitura mesmo com o foco no Nome.
    expect(screen.getByText(`Código ${NEW_CODE} lido.`)).toHaveAttribute(
      'role',
      'status',
    );
  });

  it('sem um campo em foco, o código novo fica no campo e o foco segue para o próximo campo vazio', async () => {
    const { user } = await renderModal();
    await user.type(screen.getByLabelText(/Nome/), 'Café');
    act(() => screen.getByRole('dialog', { name: 'Novo Produto' }).focus());

    scan(NEW_CODE);

    expect(getBarcode()).toHaveValue(NEW_CODE);
    expect(screen.getByLabelText(/Categoria/)).toHaveFocus();
  });

  it('o código do produto A mostra o nome dele, e "Abrir produto" abre a edição depois de confirmar o descarte', async () => {
    const { user, onOpenProduct, onClose } = await renderModal();
    await user.type(screen.getByLabelText(/Nome/), 'Café');

    scan(CODE_OF_A);

    const warning = screen.getByText(
      /Este código já é do produto/,
    ).parentElement!;
    expect(warning).toHaveTextContent(
      'Este código já é do produto Pilha AA Alcalina 4un.',
    );
    expect(getBarcode()).toHaveAttribute('aria-invalid', 'true');
    expect(getBarcode()).toHaveAccessibleDescription(
      /Este código já é do produto Pilha AA Alcalina 4un\./,
    );
    expect(
      screen.getByText(
        `O código ${CODE_OF_A} já é do produto Pilha AA Alcalina 4un.`,
      ),
    ).toHaveAttribute('role', 'status');

    await user.click(
      within(warning).getByRole('button', { name: 'Abrir produto' }),
    );
    const confirm = screen.getByRole('alertdialog', {
      name: 'Descartar o cadastro?',
    });
    expect(onOpenProduct).not.toHaveBeenCalled();

    await user.click(
      within(confirm).getByRole('button', { name: 'Descartar' }),
    );
    expect(onOpenProduct).toHaveBeenCalledWith(PRODUCT_A);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('"Continuar editando" mantém o cadastro como estava', async () => {
    const { user, onOpenProduct } = await renderModal();
    await user.type(screen.getByLabelText(/Nome/), 'Café');
    scan(CODE_OF_A);

    await user.click(screen.getByRole('button', { name: 'Abrir produto' }));
    await user.click(
      screen.getByRole('button', { name: 'Continuar editando' }),
    );

    expect(onOpenProduct).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Nome/)).toHaveValue('Café');
    expect(getBarcode()).toHaveValue(CODE_OF_A);
  });

  it('"Limpar código" tira o código repetido e devolve o foco ao campo', async () => {
    const { user } = await renderModal();
    scan(CODE_OF_A);

    await user.click(screen.getByRole('button', { name: 'Limpar código' }));

    expect(getBarcode()).toHaveValue('');
    expect(getBarcode()).toHaveFocus();
    expect(screen.queryByText(/Este código já é do produto/)).toBeNull();
  });

  it('não salva com o código de outro produto, nem digitado', async () => {
    const { user, container } = await renderModal();
    await fillForm(user, container);
    await user.type(getBarcode(), CODE_OF_A);

    await user.click(getSave());

    expect(createProduct).not.toHaveBeenCalled();
    expect(getBarcode()).toHaveFocus();
    expect(screen.getByText(/Este código já é do produto/)).toBeInTheDocument();
  });

  it('a leitura inválida avisa "Código não reconhecido" sem apagar os outros campos, e dá para ler de novo', async () => {
    const { user } = await renderModal();
    await user.type(screen.getByLabelText(/Nome/), 'Café');
    act(() => getBarcode().focus());

    scan(MISREAD_CODE);

    expect(getBarcode()).toHaveAccessibleDescription(
      'Código não reconhecido. Leia de novo ou digite',
    );
    expect(getBarcode()).toHaveAttribute('aria-invalid', 'true');
    expect(getBarcode()).toHaveFocus();
    expect(screen.getByLabelText(/Nome/)).toHaveValue('Café');

    // Outra leitura, agora boa, troca o código e tira o aviso.
    scan(NEW_CODE);
    expect(getBarcode()).toHaveValue(NEW_CODE);
    expect(getBarcode()).not.toHaveAttribute('aria-invalid');
    expect(
      screen.queryByText('Código não reconhecido. Leia de novo ou digite'),
    ).toBeNull();
  });

  it('depois da leitura inválida, dá para digitar o código', async () => {
    const { user } = await renderModal();
    act(() => getBarcode().focus());
    scan(MISREAD_CODE);

    await user.clear(getBarcode());
    await user.type(getBarcode(), NEW_CODE);

    expect(getBarcode()).toHaveValue(NEW_CODE);
    expect(getBarcode()).not.toHaveAttribute('aria-invalid');
  });

  it('no próprio campo, a digitação que acelera no meio fica inteira, e não só o pedaço rápido', async () => {
    await renderModal();
    const field = getBarcode() as HTMLInputElement;
    act(() => field.focus());
    const code = '7894321908229';
    // Os 5 primeiros dígitos devagar, como uma pessoa; os outros 8 rápidos,
    // como o leitor. O relógio é do teste.
    const now = vi.spyOn(Date, 'now');
    let time = 1_000_000;
    act(() => {
      [...code].forEach((key, index) => {
        time += index < 5 ? 200 : 5;
        now.mockReturnValue(time);
        fireEvent.keyDown(field, { key });
        fireEvent.change(field, { target: { value: field.value + key } });
      });
      now.mockReturnValue(time + 5);
      fireEvent.keyDown(field, { key: 'Enter' });
    });
    now.mockRestore();

    expect(field).toHaveValue(code);
    expect(field).not.toHaveAttribute('aria-invalid');
  });

  it('abre com o código já lido na lista ("Cadastrar com este código")', async () => {
    render(
      <ProductModal
        initialBarcode={NEW_CODE}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />,
    );

    expect(getBarcode()).toHaveValue(NEW_CODE);
  });
});

describe('ProductModal — falhas ao salvar com código de barras', () => {
  it('o 409 ao salvar mostra a mensagem no campo e preserva os dados', async () => {
    vi.mocked(createProduct).mockRejectedValueOnce(
      new BackendRequestError(
        409,
        '/api/v1/products',
        'barcode já cadastrado em outro produto.',
      ),
    );
    const { user, container, onSuccess } = await renderModal();
    await fillForm(user, container);
    await user.type(getBarcode(), NEW_CODE);

    await user.click(getSave());

    await waitFor(() => expect(getBarcode()).toHaveFocus(), {
      timeout: 5000,
    });
    expect(getBarcode()).toHaveAccessibleDescription(
      /^Já existe outro produto com este código de barras\./,
    );
    expect(getBarcode()).toHaveValue(NEW_CODE);
    expect(screen.getByLabelText(/Nome/)).toHaveValue('Café');
    expect(screen.getByLabelText(/Preço no cartão/)).toHaveValue('21,90');
    expect(onSuccess).not.toHaveBeenCalled();
    // Sem o erro geral repetindo o aviso do campo.
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a falha de rede não trava o cadastro: os dados ficam e dá para salvar de novo', async () => {
    vi.mocked(createProduct).mockRejectedValueOnce(
      new TypeError('Failed to fetch'),
    );
    const { user, container, onSuccess } = await renderModal();
    await fillForm(user, container);
    act(() => getBarcode().focus());
    scan(NEW_CODE);

    await user.click(getSave());

    expect(
      await screen.findByRole('alert', {}, { timeout: 5000 }),
    ).toHaveTextContent(/falar com o servidor/);
    expect(getBarcode()).toHaveValue(NEW_CODE);
    expect(screen.getByLabelText(/Nome/)).toHaveValue('Café');
    expect(getSave()).toBeEnabled();

    await user.click(getSave());
    await waitFor(() => expect(onSuccess).toHaveBeenCalled(), {
      timeout: 5000,
    });
    expect(createProduct).toHaveBeenCalledTimes(2);
  });
});
