import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import {
  createCategory,
  fetchCategories,
} from '../../../infrastructure/api/categoryApi.js';
import { createProduct } from '../../../infrastructure/api/productApi.js';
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

const NEW_CATEGORY = '+ Nova categoria';

beforeEach(() => {
  vi.mocked(fetchCategories)
    .mockReset()
    .mockResolvedValue(['Tênis', 'Alimentos', 'Perfumes']);
  vi.mocked(createCategory)
    .mockReset()
    .mockImplementation(async (name) => name);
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
  const view = render(<ProductModal onClose={onClose} onSuccess={onSuccess} />);
  // A lista chega da API depois da abertura.
  await screen.findByRole('option', { name: 'Tênis' });
  return { user: userEvent.setup(), onClose, onSuccess, ...view };
}

function getCategorySelect() {
  return screen.getByRole('combobox', { name: /Categoria/ });
}

// Tudo o que o cadastro exige, menos a categoria.
async function fillOtherRequiredFields(
  user: ReturnType<typeof userEvent.setup>,
  container: HTMLElement,
) {
  await user.type(screen.getByLabelText(/Nome \*/), 'Tênis de corrida');
  await user.type(screen.getByLabelText(/Preço no cartão/), '219,90');
  await user.upload(
    container.querySelector<HTMLInputElement>(
      'input[type="file"]:not([capture])',
    )!,
    new File(['foto'], 'tenis.png', { type: 'image/png' }),
  );
}

async function startNewCategory(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(getCategorySelect(), NEW_CATEGORY);
  return screen.getByLabelText('Nome da nova categoria');
}

describe('ProductModal — categoria da API', () => {
  it('lista as categorias do backend em ordem alfabética, com a opção de criar no fim', async () => {
    await renderModal();

    // Só as do campo de categoria: o de fornecedor tem as suas.
    const options = within(screen.getByLabelText(/Categoria/))
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(options).toEqual([
      'Selecione...',
      'Alimentos',
      'Perfumes',
      'Tênis',
      NEW_CATEGORY,
    ]);
  });

  it('o produto passa a pertencer à categoria escolhida', async () => {
    const { user, container, onSuccess } = await renderModal();
    await fillOtherRequiredFields(user, container);

    await user.selectOptions(getCategorySelect(), 'Perfumes');
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'Perfumes' }),
    );
    expect(onSuccess).toHaveBeenCalled();
  });

  it('avisa quando a lista não carrega e tenta de novo', async () => {
    vi.mocked(fetchCategories)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(['Tênis']);
    render(<ProductModal onClose={() => {}} onSuccess={() => {}} />);
    const user = userEvent.setup();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as categorias.',
    );
    // Sem a lista, não dá para conferir se uma categoria nova já existe.
    expect(
      screen.queryByRole('option', { name: NEW_CATEGORY }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('option', { name: 'Tênis' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(getCategorySelect()).toHaveFocus();
  });
});

describe('ProductModal — nova categoria', () => {
  it('cria a categoria, deixa ela selecionada e o produto vai com ela', async () => {
    const { user, container } = await renderModal();
    await fillOtherRequiredFields(user, container);

    const newName = await startNewCategory(user);
    expect(newName).toHaveFocus();
    await user.type(newName, '  Bijuterias ');
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }));

    expect(createCategory).toHaveBeenCalledWith('Bijuterias');
    const select = getCategorySelect();
    expect(select).toHaveValue('Bijuterias');
    expect(select).toHaveFocus();
    expect(
      screen.queryByLabelText('Nome da nova categoria'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('Categoria "Bijuterias" criada e selecionada.'),
    ).toHaveAttribute('role', 'status');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'Bijuterias' }),
    );
  });

  it('o Enter no nome cria a categoria sem salvar o produto', async () => {
    const { user } = await renderModal();

    const newName = await startNewCategory(user);
    await user.type(newName, 'Bijuterias{Enter}');

    expect(createCategory).toHaveBeenCalledWith('Bijuterias');
    expect(getCategorySelect()).toHaveValue('Bijuterias');
    expect(createProduct).not.toHaveBeenCalled();
    // O Enter não chega a validar o produto.
    expect(screen.queryByText('Informe o nome')).not.toBeInTheDocument();
  });

  it('avisa que "Tenis" já existe como "Tênis" e sugere a existente', async () => {
    const { user } = await renderModal();

    const newName = await startNewCategory(user);
    await user.type(newName, 'tenis');
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Já existe a categoria "Tênis".',
    );
    expect(newName).toHaveAttribute('aria-invalid', 'true');
    expect(newName).toHaveAccessibleDescription(
      'Já existe a categoria "Tênis".',
    );
    expect(createCategory).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Usar "Tênis"' }));

    expect(getCategorySelect()).toHaveValue('Tênis');
    expect(getCategorySelect()).toHaveFocus();
    expect(
      screen.queryByLabelText('Nome da nova categoria'),
    ).not.toBeInTheDocument();
  });

  it('sugere a existente quando o backend recusa o nome repetido', async () => {
    // Outra pessoa criou "Perfumaria" depois que a lista carregou.
    vi.mocked(createCategory).mockRejectedValue(
      new BackendRequestError(409, '/api/v1/categories', 'Categoria já existe'),
    );
    const { user } = await renderModal();
    vi.mocked(fetchCategories).mockResolvedValue(['Perfumaria', 'Tênis']);

    const newName = await startNewCategory(user);
    await user.type(newName, 'perfumaria{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Já existe a categoria "Perfumaria".',
    );
    expect(
      screen.getByRole('button', { name: 'Usar "Perfumaria"' }),
    ).toBeInTheDocument();
  });

  it('pede o nome antes de criar', async () => {
    const { user } = await renderModal();

    await startNewCategory(user);
    await user.click(screen.getByRole('button', { name: 'Criar categoria' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Informe o nome da categoria',
    );
    expect(createCategory).not.toHaveBeenCalled();
  });

  it('avisa, sem fechar a criação, quando o servidor não responde', async () => {
    vi.mocked(createCategory).mockRejectedValue(
      new TypeError('Failed to fetch'),
    );
    const { user } = await renderModal();

    const newName = await startNewCategory(user);
    await user.type(newName, 'Bijuterias{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível falar com o servidor',
    );
    expect(newName).toHaveValue('Bijuterias');
  });

  it('o Esc desiste só da categoria nova e volta para a escolhida antes', async () => {
    const { user, onClose } = await renderModal();
    await user.selectOptions(getCategorySelect(), 'Alimentos');

    const newName = await startNewCategory(user);
    await user.type(newName, 'Bij');
    await user.keyboard('{Escape}');

    expect(
      screen.queryByLabelText('Nome da nova categoria'),
    ).not.toBeInTheDocument();
    // O cadastro continua aberto, sem perguntar se deve ser descartado.
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(getCategorySelect()).toHaveValue('Alimentos');
    expect(getCategorySelect()).toHaveFocus();
  });

  it('o Esc num botão da caixa também desiste só da categoria nova', async () => {
    const { user, onClose } = await renderModal();
    await user.selectOptions(getCategorySelect(), 'Alimentos');

    const newName = await startNewCategory(user);
    await user.type(newName, 'Bijuterias');
    await user.tab();
    expect(
      screen.getByRole('button', { name: 'Criar categoria' }),
    ).toHaveFocus();
    await user.keyboard('{Escape}');

    expect(
      screen.queryByLabelText('Nome da nova categoria'),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(getCategorySelect()).toHaveValue('Alimentos');
    expect(getCategorySelect()).toHaveFocus();
  });

  it('salvar com a criação aberta pede a categoria em vez de usar a anterior', async () => {
    const { user, container } = await renderModal();
    await fillOtherRequiredFields(user, container);
    await user.selectOptions(getCategorySelect(), 'Alimentos');

    await startNewCategory(user);
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(getCategorySelect()).toHaveAccessibleDescription(
      'Escolha a categoria',
    );
    expect(createProduct).not.toHaveBeenCalled();
  });

  it('"Cancelar" da categoria não fecha o formulário', async () => {
    const { user, onClose } = await renderModal();

    await startNewCategory(user);
    await user.click(
      screen.getByRole('button', { name: 'Cancelar nova categoria' }),
    );

    expect(
      screen.queryByLabelText('Nome da nova categoria'),
    ).not.toBeInTheDocument();
    expect(getCategorySelect()).toHaveValue('');
    expect(getCategorySelect()).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('ProductModal — categoria que o servidor ainda não aceita', () => {
  it('explica a recusa e mantém o formulário preenchido', async () => {
    // Até a #92, a categoria criada no ERP fica só no navegador e o backend
    // recusa o produto com ela.
    vi.mocked(createProduct).mockRejectedValue(
      new BackendRequestError(
        400,
        '/api/v1/products',
        'category deve ser uma das seguintes opções: Alimentos, Bebidas',
      ),
    );
    const { user, container, onSuccess } = await renderModal();
    await fillOtherRequiredFields(user, container);
    const newName = await startNewCategory(user);
    await user.type(newName, 'Bijuterias{Enter}');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'A categoria "Bijuterias" ainda não está disponível no servidor. Escolha outra categoria da lista para salvar o produto.',
    );
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Nome \*/)).toHaveValue('Tênis de corrida');

    // Trocar por uma categoria da lista salva o produto.
    vi.mocked(createProduct).mockResolvedValue({} as never);
    await user.selectOptions(getCategorySelect(), 'Alimentos');
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(createProduct).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: 'Alimentos' }),
    );
  });
});
