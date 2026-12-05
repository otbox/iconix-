import { MemoryRouter } from 'react-router';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import { fetchCategories } from '../../../infrastructure/api/categoryApi.js';
import {
  fetchProducts,
  updateProduct,
} from '../../../infrastructure/api/productApi.js';
import { ProductsPage } from './ProductsPage.js';

vi.mock('../../../infrastructure/api/productApi.js', () => ({
  fetchProducts: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
}));

vi.mock('../../../infrastructure/api/categoryApi.js', () => ({
  // Lista com subcategorias, do campo de subcategoria: nenhuma aqui.
  fetchCategoryList: vi.fn(async () => []),
  fetchCategories: vi.fn(),
  createCategory: vi.fn(),
}));

function product(
  name: string,
  createdAt: string,
  changes: Partial<Product> = {},
): Product {
  return {
    id: `id-${name}`,
    name,
    category: 'Alimentos',
    subcategoryId: null,
    subcategory: null,
    basePrice: 2190,
    pixDiscountPercent: 9.13,
    pixDiscountAmount: 200,
    pixPrice: 1990,
    costPrice: 0,
    minStock: 0,
    description: null,
    imageUrl: `https://fotos.example/${name}.jpg`,
    code: 'K7P2Q',
    barcode: null,
    imageKey: `products/${name}.jpg`,
    images: [],
    isActiveInCatalog: true,
    isFeatured: false,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
    createdAt,
    updatedAt: createdAt,
    ...changes,
  };
}

const CAFE = product('Café', '2026-10-01T10:00:00.000Z');

beforeEach(() => {
  vi.mocked(fetchProducts).mockReset().mockResolvedValue([CAFE]);
  vi.mocked(fetchCategories).mockReset().mockResolvedValue(['Alimentos']);
  vi.mocked(updateProduct)
    .mockReset()
    .mockResolvedValue({} as never);
});

// Linha da tabela de um produto, achada pelo nome.
function getRow(name: string) {
  return screen.getByRole('row', { name: new RegExp(name) });
}

// "Editar" fica no menu ⋮ da linha, como no Figma. Devolve o ⋮, para onde
// o foco volta quando o formulário fecha.
async function openEdit(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  const more = await screen.findByRole('button', {
    name: `Mais ações para ${name}`,
  });
  await user.click(more);
  await user.click(screen.getByRole('menuitem', { name: 'Editar' }));
  await screen.findByRole('dialog', { name: 'Editar produto' });
  return more;
}

describe('ProductsPage — edição', () => {
  it('editar o preço salva, recarrega a lista com o preço novo e avisa', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    const edit = await openEdit(user, 'Café');
    // A nova busca da lista só termina quando o teste quiser.
    let finishReload!: (products: Product[]) => void;
    vi.mocked(fetchProducts).mockReturnValue(
      new Promise((resolve) => {
        finishReload = resolve;
      }),
    );

    const basePrice = screen.getByLabelText(/Preço no cartão/);
    await user.clear(basePrice);
    await user.type(basePrice, '24,90');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(updateProduct).toHaveBeenCalledWith(CAFE.id, { basePrice: 2490 });
    expect(screen.getByRole('status')).toHaveTextContent('Produto atualizado');
    // Enquanto a lista é buscada de novo, a linha continua na tela, e o foco
    // volta para o botão que abriu a edição.
    expect(
      screen.queryByText('Carregando produtos...'),
    ).not.toBeInTheDocument();
    expect(edit).toHaveFocus();

    await act(async () =>
      finishReload([
        {
          ...CAFE,
          basePrice: 2490,
          pixDiscountAmount: 227,
          pixPrice: 2263,
        },
      ]),
    );

    expect(within(getRow('Café')).getByText('24,90')).toBeVisible();
    expect(edit).toHaveFocus();
  });

  it('desligar "Aparece no catálogo" mostra o selo de inativo na listagem', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    await openEdit(user, 'Café');
    expect(within(getRow('Café')).getByText('Ativo')).toBeInTheDocument();
    vi.mocked(fetchProducts).mockResolvedValue([
      { ...CAFE, isActiveInCatalog: false },
    ]);

    await user.click(
      screen.getByRole('switch', { name: 'Aparece no catálogo' }),
    );
    await user.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    expect(updateProduct).toHaveBeenCalledWith(CAFE.id, {
      isActiveInCatalog: false,
    });
    expect(
      await within(getRow('Café')).findByText('Inativo'),
    ).toBeInTheDocument();
  });

  it('lista os mais recentes primeiro, e o editado não muda de página', async () => {
    // Sete produtos: com seis por página, o mais antigo fica na página 2.
    const products = [1, 2, 3, 4, 5, 6, 7].map((day) =>
      product(`Produto ${day}`, `2026-10-0${day}T10:00:00.000Z`),
    );
    vi.mocked(fetchProducts).mockResolvedValue([...products].reverse());
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );

    await screen.findByText('Produto 7');
    const names = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getByText(/^Produto \d$/).textContent);
    expect(names).toEqual([
      'Produto 7',
      'Produto 6',
      'Produto 5',
      'Produto 4',
      'Produto 3',
      'Produto 2',
    ]);

    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await openEdit(user, 'Produto 1');
    // O backend não garante a ordem: na nova busca, ela vem diferente.
    vi.mocked(fetchProducts).mockResolvedValue([
      { ...products[0], basePrice: 990, pixDiscountAmount: 90, pixPrice: 900 },
      ...products.slice(1),
    ]);
    const basePrice = screen.getByLabelText(/Preço no cartão/);
    await user.clear(basePrice);
    await user.type(basePrice, '9,90');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    expect(
      await within(getRow('Produto 1')).findByText('9,90'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Exibindo 7 a 7 de 7 produtos/),
    ).toBeInTheDocument();
  });

  it('com a edição aberta, o Tab não sai do formulário para a lista atrás dele', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    await openEdit(user, 'Café');
    const dialog = screen.getByRole('dialog', { name: 'Editar produto' });

    // Logo depois de abrir, o foco está no próprio diálogo. Sem o laço, o
    // Shift+Tab chegaria aos botões da última linha da tabela.
    await user.tab({ shift: true });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await user.tab({ shift: true });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await user.tab();
    await user.tab();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });

  it('abrir outro produto com a edição aberta não aproveita os campos do anterior', async () => {
    const PAO = product('Pão', '2026-10-02T10:00:00.000Z', {
      basePrice: 990,
      pixDiscountPercent: 10.1,
      pixDiscountAmount: 100,
      pixPrice: 890,
    });
    vi.mocked(fetchProducts).mockResolvedValue([PAO, CAFE]);
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    await openEdit(user, 'Café');

    // Um leitor de tela que ignora o aria-modal ainda alcança a lista.
    await user.click(
      screen.getByRole('button', { name: 'Mais ações para Pão' }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Editar' }));

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByLabelText(/Nome/)).toHaveValue('Pão');
    expect(screen.getByLabelText(/Preço no cartão/)).toHaveValue('9,90');

    // Nada mudou no pão: salvar só fecha, sem gravar nele os dados do café.
    await user.click(screen.getByRole('button', { name: /Salvar alterações/ }));
    expect(updateProduct).not.toHaveBeenCalled();
  });

  it('o filtro de categoria continua à vista quando o último produto dela muda de categoria', async () => {
    const SUCO = product('Suco', '2026-10-02T10:00:00.000Z', {
      category: 'Bebidas',
    });
    vi.mocked(fetchProducts).mockResolvedValue([SUCO, CAFE]);
    vi.mocked(fetchCategories).mockResolvedValue(['Alimentos', 'Bebidas']);
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    await screen.findByText('Suco');
    const categoryFilter = screen.getByDisplayValue('Todas as categorias');
    await user.selectOptions(categoryFilter, 'Bebidas');
    expect(screen.queryByText('Café')).not.toBeInTheDocument();

    await openEdit(user, 'Suco');
    // A lista de categorias do formulário chega da API depois da abertura.
    await within(screen.getByRole('dialog')).findByRole('option', {
      name: 'Alimentos',
    });
    vi.mocked(fetchProducts).mockResolvedValue([
      { ...SUCO, category: 'Alimentos' },
      CAFE,
    ]);
    await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    // Nenhum produto é mais de Bebidas: o campo mostra o filtro que vale, e a
    // lista vazia combina com ele.
    expect(
      await screen.findByText(
        'Nenhum produto encontrado para os filtros aplicados.',
      ),
    ).toBeInTheDocument();
    expect(categoryFilter).toHaveValue('Bebidas');

    await user.selectOptions(categoryFilter, '');
    expect(getRow('Suco')).toBeInTheDocument();
    expect(getRow('Café')).toBeInTheDocument();
  });

  it('quando a última página some, "Anterior" volta uma página no primeiro clique', async () => {
    // Treze produtos ativos: com seis por página, o mais antigo fica sozinho
    // na página 3.
    const products = Array.from({ length: 13 }, (_, i) =>
      product(
        `Produto ${i + 1}`,
        `2026-10-${String(i + 1).padStart(2, '0')}T10:00:00.000Z`,
      ),
    );
    vi.mocked(fetchProducts).mockResolvedValue(products);
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    await screen.findByText('Produto 13');
    await user.selectOptions(
      screen.getByDisplayValue('Status: Todos'),
      'ativo',
    );
    await user.click(screen.getByRole('button', { name: 'Página 3' }));
    expect(screen.getByText(/Exibindo 13 a 13 de 13 produtos/)).toBeVisible();

    // O único da página 3 sai do catálogo e deixa o filtro "Ativo".
    await openEdit(user, 'Produto 1');
    vi.mocked(fetchProducts).mockResolvedValue([
      { ...products[0], isActiveInCatalog: false },
      ...products.slice(1),
    ]);
    await user.click(
      screen.getByRole('switch', { name: 'Aparece no catálogo' }),
    );
    await user.click(screen.getByRole('button', { name: /Salvar alterações/ }));
    expect(
      await screen.findByText(/Exibindo 7 a 12 de 12 produtos/),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Anterior' }));

    expect(screen.getByText(/Exibindo 1 a 6 de 12 produtos/)).toBeVisible();
  });

  it('produto excluído durante a edição: ao fechar, a lista recarrega sem ele', async () => {
    const PAO = product('Pão', '2026-10-02T10:00:00.000Z');
    vi.mocked(fetchProducts).mockResolvedValue([PAO, CAFE]);
    vi.mocked(updateProduct).mockRejectedValue(
      new BackendRequestError(404, `/api/v1/products/${CAFE.id}`),
    );
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    await openEdit(user, 'Café');
    // Outra pessoa excluiu o café: a próxima busca já vem sem ele.
    vi.mocked(fetchProducts).mockResolvedValue([PAO]);

    const basePrice = screen.getByLabelText(/Preço no cartão/);
    await user.clear(basePrice);
    await user.type(basePrice, '24,90');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este produto foi excluído. Feche o formulário: a lista será atualizada.',
    );
    expect(fetchProducts).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Mais ações para Café' }),
      ).not.toBeInTheDocument(),
    );
    expect(getRow('Pão')).toBeInTheDocument();
    // O ⋮ que abriu o formulário saiu da lista: o foco vai para o título, e
    // não se perde.
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });
});
