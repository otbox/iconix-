import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import { fetchCategories } from '../../../infrastructure/api/categoryApi.js';
import {
  createProduct,
  updateProduct,
} from '../../../infrastructure/api/productApi.js';
import { ProductModal } from './ProductModal.js';
import { prepareProductImage } from './productImage.js';

vi.mock('../../../infrastructure/api/productApi.js', () => ({
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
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

const PRODUCT: Product = {
  id: 'f3b0c7a2-0000-4000-8000-000000000001',
  name: 'Café Especial',
  category: 'Alimentos',
  subcategoryId: null,
  subcategory: null,
  basePrice: 2190,
  pixDiscountPercent: 9.13,
  pixDiscountAmount: 200,
  pixPrice: 1990,
  costPrice: 1250,
  minStock: 0,
  description: 'Torra média',
  imageUrl: 'https://fotos.example/cafe.jpg',
  code: 'K7P2Q',
  barcode: null,
  imageKey: 'products/cafe.jpg',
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

beforeEach(() => {
  vi.mocked(fetchCategories)
    .mockReset()
    .mockResolvedValue(['Alimentos', 'Bebidas']);
  vi.mocked(updateProduct)
    .mockReset()
    .mockResolvedValue({} as never);
  vi.mocked(createProduct).mockReset();
  vi.mocked(prepareProductImage)
    .mockReset()
    .mockImplementation(async (file) => file);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

async function renderEdit(product: Product = PRODUCT) {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  const onProductGone = vi.fn();
  const view = render(
    <ProductModal
      product={product}
      onClose={onClose}
      onSuccess={onSuccess}
      onProductGone={onProductGone}
    />,
  );
  // A lista de categorias chega da API depois da abertura.
  await screen.findByRole('option', { name: 'Bebidas' });
  return {
    user: userEvent.setup(),
    onClose,
    onSuccess,
    onProductGone,
    ...view,
  };
}

function getSave() {
  return screen.getByRole('button', { name: /Salvar alterações/ });
}

function getCatalogSwitch() {
  return screen.getByRole('switch', { name: 'Aparece no catálogo' });
}

describe('ProductModal — edição', () => {
  it('abre como "Editar produto", preenchido com os dados e a foto atual', async () => {
    await renderEdit();

    expect(
      screen.getByRole('dialog', { name: 'Editar produto' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Nome/)).toHaveValue('Café Especial');
    expect(screen.getByLabelText(/Categoria/)).toHaveValue('Alimentos');
    expect(screen.getByLabelText(/Desconto \(%\)/)).toHaveValue('9,13');
    // O preço Pix é calculado: aparece no resumo, não num campo.
    expect(screen.getByText('Preço no Pix')).toBeInTheDocument();
    expect(screen.getByLabelText(/Preço no cartão/)).toHaveValue('21,90');
    expect(screen.getByLabelText(/Preço de custo/)).toHaveValue('12,50');
    expect(screen.getByLabelText(/Descrição/)).toHaveValue('Torra média');
    expect(
      screen.getByRole('img', { name: 'Foto atual do produto' }),
    ).toHaveAttribute('src', PRODUCT.imageUrl);
    expect(
      screen.getByText('Opcional: sem foto nova, fica a atual.'),
    ).toBeInTheDocument();
    expect(getCatalogSwitch()).toBeChecked();
  });

  it('na edição não pede quantidade inicial: o saldo muda pela tela de Estoque', async () => {
    await renderEdit();

    expect(
      screen.queryByLabelText(/Quantidade inicial em estoque/),
    ).not.toBeInTheDocument();
  });

  it('abre com o estoque mínimo atual do produto, inclusive zero', async () => {
    const { unmount } = await renderEdit({ ...PRODUCT, minStock: 5 });
    expect(screen.getByLabelText(/Estoque mínimo/)).toHaveValue('5');
    unmount();

    await renderEdit();
    expect(screen.getByLabelText(/Estoque mínimo/)).toHaveValue('0');
  });

  it('alterar o estoque mínimo envia só ele, sem aceitar letras', async () => {
    const { user, onSuccess } = await renderEdit({ ...PRODUCT, minStock: 5 });
    const minimum = screen.getByLabelText(/Estoque mínimo/);
    await user.clear(minimum);
    await user.type(minimum, '8a');

    expect(minimum).toHaveValue('8');

    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, { minStock: 8 });
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('apagar o estoque mínimo grava zero', async () => {
    const { user } = await renderEdit({ ...PRODUCT, minStock: 5 });
    await user.clear(screen.getByLabelText(/Estoque mínimo/));

    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, { minStock: 0 });
  });

  it('abre com o custo vazio quando o produto foi cadastrado sem custo', async () => {
    await renderEdit({ ...PRODUCT, costPrice: 0, description: null });

    expect(screen.getByLabelText(/Preço de custo/)).toHaveValue('');
    expect(screen.getByLabelText(/Descrição/)).toHaveValue('');
  });

  it('envia só o preço alterado, sem foto, e mantém a foto atual', async () => {
    const { user, onClose, onSuccess } = await renderEdit();
    const basePrice = screen.getByLabelText(/Preço no cartão/);
    await user.clear(basePrice);
    await user.type(basePrice, '24,90');

    await user.click(getSave());

    // Sem a foto no PATCH, o backend mantém a atual.
    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      basePrice: 2490,
    });
    expect(createProduct).not.toHaveBeenCalled();
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('muda só o desconto do Pix: envia o percentual e não o preço', async () => {
    const { user } = await renderEdit();
    const discount = screen.getByLabelText(/Desconto \(%\)/);
    await user.clear(discount);
    await user.type(discount, '12,5');

    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      pixDiscountPercent: 12.5,
    });
  });

  it('desligar o desconto no Pix envia desconto zero', async () => {
    const { user } = await renderEdit();

    await user.click(screen.getByLabelText('Aplicar desconto no Pix'));
    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      pixDiscountPercent: 0,
    });
  });

  it('ligar o desconto num produto que não tinha envia o percentual', async () => {
    const { user } = await renderEdit({ ...PRODUCT, pixDiscountPercent: 0 });
    expect(screen.getByLabelText('Aplicar desconto no Pix')).not.toBeChecked();

    await user.click(screen.getByLabelText('Aplicar desconto no Pix'));
    await user.type(screen.getByLabelText(/Desconto \(%\)/), '3');
    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      pixDiscountPercent: 3,
    });
  });

  it('informar o markup refaz o preço, e é o preço que vai no PATCH', async () => {
    const { user } = await renderEdit();
    // Custo R$ 12,50 com 100% de markup: R$ 25,00.
    const markup = screen.getByLabelText('Markup');
    await user.clear(markup);
    await user.type(markup, '100');

    expect(screen.getByLabelText(/Preço no cartão/)).toHaveValue('25,00');
    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      basePrice: 2500,
    });
  });

  it('o markup aparece calculado a partir do custo e do preço do produto', async () => {
    await renderEdit();

    // (21,90 − 12,50) ÷ 12,50 = 75,2%.
    expect(screen.getByLabelText('Markup')).toHaveValue('75,2');
  });

  it('trocar a categoria envia só a categoria escolhida', async () => {
    const { user } = await renderEdit();

    await user.selectOptions(screen.getByLabelText(/Categoria/), 'Bebidas');
    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      category: 'Bebidas',
    });
  });

  it('mantém escolhida a categoria antiga fora da lista e não a reenvia', async () => {
    const { user } = await renderEdit({ ...PRODUCT, category: 'Antiga' });
    expect(screen.getByLabelText(/Categoria/)).toHaveValue('Antiga');

    const basePrice = screen.getByLabelText(/Preço no cartão/);
    await user.clear(basePrice);
    await user.type(basePrice, '24,90');
    await user.click(getSave());

    // Reenviar a categoria que o backend não aceita mais impediria salvar
    // o preço.
    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      basePrice: 2490,
    });
  });

  it('desligar "Aparece no catálogo" envia isActiveInCatalog falso', async () => {
    const { user } = await renderEdit();
    const catalogSwitch = getCatalogSwitch();
    expect(catalogSwitch).toHaveAccessibleDescription(
      'Desligado, o produto sai do catálogo público e continua aqui no ERP.',
    );

    await user.click(catalogSwitch);
    expect(catalogSwitch).not.toBeChecked();
    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      isActiveInCatalog: false,
    });
  });

  it('religa pelo teclado um produto fora do catálogo', async () => {
    const { user } = await renderEdit({ ...PRODUCT, isActiveInCatalog: false });
    const catalogSwitch = getCatalogSwitch();
    expect(catalogSwitch).not.toBeChecked();

    catalogSwitch.focus();
    await user.keyboard(' ');
    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      isActiveInCatalog: true,
    });
  });

  it('com foto nova, envia a foto e mostra a prévia no lugar da atual', async () => {
    const { user, container } = await renderEdit();
    const photo = new File(['nova'], 'nova.png', { type: 'image/png' });

    await user.upload(
      container.querySelector<HTMLInputElement>(
        'input[type="file"]:not([capture])',
      )!,
      photo,
    );

    expect(
      await screen.findByRole('img', { name: 'Prévia da foto do produto' }),
    ).toHaveAttribute('src', 'blob:preview');
    expect(
      screen.queryByRole('img', { name: 'Foto atual do produto' }),
    ).not.toBeInTheDocument();

    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, { image: photo });
  });

  it('apagar a descrição e o custo envia texto vazio e custo zero', async () => {
    const { user } = await renderEdit();

    await user.clear(screen.getByLabelText(/Descrição/));
    await user.clear(screen.getByLabelText(/Preço de custo/));
    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      description: '',
      costPrice: 0,
    });
  });

  it('sem nada alterado, salvar só fecha, sem chamar o servidor', async () => {
    const { user, onClose, onSuccess } = await renderEdit();

    await user.click(getSave());

    expect(updateProduct).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('confere os campos como no cadastro antes de enviar', async () => {
    const { user } = await renderEdit();
    const name = screen.getByLabelText(/Nome/);

    await user.clear(name);
    await user.click(getSave());

    expect(name).toHaveFocus();
    expect(name).toHaveAccessibleDescription('Informe o nome');
    expect(updateProduct).not.toHaveBeenCalled();
  });

  it('avisa quando o produto foi excluído e, ao fechar, pede a lista de novo', async () => {
    vi.mocked(updateProduct).mockRejectedValue(
      new BackendRequestError(404, `/api/v1/products/${PRODUCT.id}`),
    );
    const { user, onClose, onSuccess, onProductGone } = await renderEdit();
    await user.click(getCatalogSwitch());

    await user.click(getSave());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este produto foi excluído. Feche o formulário: a lista será atualizada.',
    );
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    // Não há mais o que salvar.
    expect(getSave()).toBeDisabled();

    // Mesmo com a chave alterada, fecha sem perguntar se descarta: as
    // alterações não têm mais onde ser salvas.
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onProductGone).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('explica a recusa do servidor sem repetir o texto cru', async () => {
    vi.mocked(updateProduct).mockRejectedValue(
      new BackendRequestError(
        400,
        `/api/v1/products/${PRODUCT.id}`,
        'basePrice must be a positive number',
      ),
    );
    const { user } = await renderEdit();
    const basePrice = screen.getByLabelText(/Preço no cartão/);
    await user.clear(basePrice);
    await user.type(basePrice, '5');

    await user.click(getSave());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'O servidor não aceitou o campo Preço no cartão',
    );
    expect(alert).not.toHaveTextContent('must be');
  });
});

describe('ProductModal — descartar a edição', () => {
  it('sem alterações, o Esc fecha direto', async () => {
    const { user, onClose } = await renderEdit();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('com alterações, pergunta antes e diz que o produto continua como estava', async () => {
    const { user, onClose } = await renderEdit();
    await user.click(getCatalogSwitch());

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(
      screen.getByRole('alertdialog', { name: 'Descartar as alterações?' }),
    ).toHaveAccessibleDescription(
      'As alterações serão perdidas. O produto continua como estava.',
    );
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Descartar' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(updateProduct).not.toHaveBeenCalled();
  });
});

describe('ProductModal — código e EAN na edição', () => {
  it('mostra o código do produto, que não se edita', async () => {
    await renderEdit();

    expect(screen.getByText('Código #K7P2Q')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('K7P2Q')).not.toBeInTheDocument();
  });

  it('abre com o EAN atual e manda só ele quando muda', async () => {
    const { user } = await renderEdit({
      ...PRODUCT,
      barcode: '7891033481026',
    });
    const barcode = screen.getByLabelText('Código de barras (EAN)');
    expect(barcode).toHaveValue('7891033481026');

    await user.clear(barcode);
    await user.type(barcode, '96385074');
    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, {
      barcode: '96385074',
    });
  });

  it('apagar o EAN manda o texto vazio, para o backend apagá-lo', async () => {
    const { user } = await renderEdit({
      ...PRODUCT,
      barcode: '7891033481026',
    });

    await user.clear(screen.getByLabelText('Código de barras (EAN)'));
    await user.click(getSave());

    expect(updateProduct).toHaveBeenCalledWith(PRODUCT.id, { barcode: '' });
  });

  it('avisa quando outro produto já tem o EAN', async () => {
    vi.mocked(updateProduct).mockRejectedValueOnce(
      new BackendRequestError(
        409,
        `/api/v1/products/${PRODUCT.id}`,
        'barcode já cadastrado em outro produto.',
      ),
    );
    const { user } = await renderEdit();

    await user.type(
      screen.getByLabelText('Código de barras (EAN)'),
      '7891033481026',
    );
    await user.click(getSave());

    // O aviso fica no campo, que recebe o foco; o resto continua como está.
    const barcode = screen.getByLabelText('Código de barras (EAN)');
    // O envio é assíncrono: no runner da CI ele passa de 1 s.
    await waitFor(() => expect(barcode).toHaveFocus(), { timeout: 5000 });
    expect(barcode).toHaveAttribute('aria-invalid', 'true');
    expect(barcode).toHaveAccessibleDescription(
      /^Já existe outro produto com este código de barras\./,
    );
    expect(barcode).toHaveValue('7891033481026');
    expect(screen.getByLabelText(/Nome/)).toHaveValue('Café Especial');
    expect(getSave()).toBeEnabled();
  });
});
