import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
import { fetchCategories } from '../../../infrastructure/api/categoryApi.js';
import { createProduct } from '../../../infrastructure/api/productApi.js';
import { ProductModal } from './ProductModal.js';
import {
  NOT_AN_IMAGE_MESSAGE,
  prepareProductImage,
  ProductImageError,
  UNREADABLE_IMAGE_MESSAGE,
} from './productImage.js';

vi.mock('../../../infrastructure/api/productApi.js', () => ({
  createProduct: vi.fn(),
}));

// A criação de categoria é testada em ProductModal.category.test.tsx.
vi.mock('../../../infrastructure/api/categoryApi.js', () => ({
  // Lista com subcategorias, do campo de subcategoria: nenhuma aqui.
  fetchCategoryList: vi.fn(async () => []),
  fetchCategories: vi.fn(),
  createCategory: vi.fn(),
}));

// O jsdom não decodifica imagens: aqui a foto passa como veio, e a redução
// em si é testada em productImage.test.ts.
vi.mock('./productImage.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./productImage.js')>()),
  prepareProductImage: vi.fn(),
}));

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
  // O ambiente de teste não gera URL para a prévia de um File do jsdom.
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

function renderModal(userOptions?: Parameters<typeof userEvent.setup>[0]) {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  const view = render(<ProductModal onClose={onClose} onSuccess={onSuccess} />);
  return { user: userEvent.setup(userOptions), onClose, onSuccess, ...view };
}

// Os dois campos de arquivo ficam escondidos atrás de "Tirar foto" e
// "Escolher da galeria".
function getFileInputs(container: HTMLElement) {
  return {
    camera: container.querySelector<HTMLInputElement>(
      'input[type="file"][capture]',
    )!,
    gallery: container.querySelector<HTMLInputElement>(
      'input[type="file"]:not([capture])',
    )!,
  };
}

async function fillRequiredFields(
  user: ReturnType<typeof userEvent.setup>,
  container: HTMLElement,
) {
  await user.type(screen.getByLabelText(/Nome/), 'Café');
  await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
  await user.upload(
    getFileInputs(container).gallery,
    new File(['foto'], 'cafe.png', { type: 'image/png' }),
  );
}

describe('ProductModal — preço no celular', () => {
  it('abre o teclado numérico com vírgula nos campos de preço', () => {
    renderModal();

    for (const label of [/Preço no cartão/, /Preço de custo/, /Markup/]) {
      const input = screen.getByLabelText(label);
      expect(input).toHaveAttribute('inputmode', 'decimal');
      // type="number" no celular recusa a vírgula dos centavos.
      expect(input).toHaveAttribute('type', 'text');
    }
  });

  it('envia em centavos o preço digitado com vírgula ou ponto', async () => {
    const { user, container, onSuccess } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '1.356,00');
    await user.type(screen.getByLabelText(/Preço de custo/), '19.90');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        basePrice: 135600,
        costPrice: 1990,
      }),
    );
    expect(onSuccess).toHaveBeenCalled();
  });

  it('descarta letras digitadas no preço de custo, em vez de aceitá-las', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    await user.type(screen.getByLabelText(/Preço de custo/), '12abc');

    expect(screen.getByLabelText(/Preço de custo/)).toHaveValue('12');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ costPrice: 1200 }),
    );
  });
});

describe('ProductModal — quantidade inicial', () => {
  it('envia a quantidade inicial do cadastro, sem aceitar letras', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    const stock = screen.getByLabelText(/Quantidade inicial em estoque/);
    await user.type(stock, '1a2');

    expect(stock).toHaveValue('12');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ stockQuantity: 12 }),
    );
  });

  it('envia o estoque mínimo informado no cadastro, sem aceitar letras', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    const minimum = screen.getByLabelText(/Estoque mínimo/);
    await user.type(minimum, '5x');

    expect(minimum).toHaveValue('5');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ minStock: 5 }),
    );
  });

  it('sem quantidade inicial, o cadastro não manda estoque', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ stockQuantity: undefined }),
    );
  });

  it('recusa quantidade acima do limite do banco, sem enviar', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    await user.type(
      screen.getByLabelText(/Quantidade inicial em estoque/),
      '2147483648',
    );

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).not.toHaveBeenCalled();
    expect(
      screen.getByLabelText(/Quantidade inicial em estoque/),
    ).toHaveAttribute('aria-invalid', 'true');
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

  it('devolve o foco ao botão que o abriu também no StrictMode do pnpm dev', async () => {
    const user = userEvent.setup();
    // O StrictMode monta o efeito do foco duas vezes, como no main.tsx.
    render(<ModalWithTrigger />, { reactStrictMode: true });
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
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    await user.type(screen.getByLabelText(/Descrição/), 'Torra média');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    const gallery = screen.getByRole('button', { name: 'Escolher da galeria' });
    expect(gallery).toHaveFocus();
    // O foco chega com o erro já ligado ao botão, para ser lido junto.
    expect(gallery).toHaveAccessibleDescription('Adicione uma foto do produto');
    expect(createProduct).not.toHaveBeenCalled();
  });

  it('leva o foco ao primeiro campo com erro, na ordem da tela', async () => {
    const { user, container } = renderModal();
    await user.upload(
      getFileInputs(container).gallery,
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
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Erro ao cadastrar produto');
    expect(scrollIntoView.mock.contexts).toContain(alert);
    expect(onSuccess).not.toHaveBeenCalled();
  });
});

describe('ProductModal — foto do produto', () => {
  const previewName = 'Prévia da foto do produto';

  // A categoria tem a própria região de status: esta é a que fica junto da
  // foto.
  function getPhotoStatus() {
    return within(screen.getByText('Foto do produto').parentElement!).getByRole(
      'status',
    );
  }

  it('"Tirar foto" abre a câmera traseira e a foto aparece na prévia', async () => {
    const { user, container } = renderModal();
    const { camera, gallery } = getFileInputs(container);
    expect(camera).toHaveAttribute('capture', 'environment');
    expect(camera).toHaveAttribute('accept', 'image/*');
    // A galeria não força a câmera.
    expect(gallery).toHaveAttribute('accept', 'image/*');
    const openCamera = vi.spyOn(camera, 'click');

    await user.click(screen.getByRole('button', { name: 'Tirar foto' }));
    expect(openCamera).toHaveBeenCalled();

    await user.upload(
      camera,
      new File(['foto'], 'foto.jpg', { type: 'image/jpeg' }),
    );

    expect(
      await screen.findByRole('img', { name: previewName }),
    ).toHaveAttribute('src', 'blob:preview');
  });

  it('"Escolher da galeria" abre o seletor de fotos', async () => {
    const { user, container } = renderModal();
    const openGallery = vi.spyOn(getFileInputs(container).gallery, 'click');

    await user.click(
      screen.getByRole('button', { name: 'Escolher da galeria' }),
    );

    expect(openGallery).toHaveBeenCalled();
  });

  it('salva o produto com a foto reduzida, e não com a original de 8 MB', async () => {
    const original = new File([new Uint8Array(8 * 1024 * 1024)], 'foto.jpg', {
      type: 'image/jpeg',
    });
    const reduced = new File(['reduzida'], 'foto.jpg', { type: 'image/jpeg' });
    vi.mocked(prepareProductImage).mockResolvedValue(reduced);
    const { user, container, onSuccess } = renderModal();
    await user.type(screen.getByLabelText(/Nome/), 'Café');
    await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    await user.upload(getFileInputs(container).camera, original);

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(prepareProductImage).toHaveBeenCalledWith(original);
    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ image: reduced }),
    );
    expect(onSuccess).toHaveBeenCalled();
  });

  it('não deixa salvar enquanto a foto é preparada', async () => {
    let finishPreparing!: (file: File) => void;
    vi.mocked(prepareProductImage).mockReturnValue(
      new Promise((resolve) => {
        finishPreparing = resolve;
      }),
    );
    const { user, container } = renderModal();
    // A região de status já existe, vazia, antes da foto: o leitor de tela
    // só anuncia a mudança de texto de uma região que ele já conhece.
    const status = getPhotoStatus();
    expect(status).toBeEmptyDOMElement();
    await user.type(screen.getByLabelText(/Nome/), 'Café');
    await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    const photo = new File(['foto'], 'foto.jpg', { type: 'image/jpeg' });
    await user.upload(getFileInputs(container).camera, photo);

    expect(status).toHaveTextContent('Preparando a foto');
    const submit = screen.getByRole('button', { name: /Salvar produto/ });
    expect(submit).toBeDisabled();

    await act(async () => finishPreparing(photo));

    expect(submit).toBeEnabled();
    expect(getPhotoStatus()).toBe(status);
    expect(status).toHaveTextContent('Foto pronta.');
  });

  it('avisa, antes do envio, quando o arquivo escolhido não é uma foto', async () => {
    // Conferência de verdade: um PDF é recusado sem nem tentar abri-lo.
    const actual =
      await vi.importActual<typeof import('./productImage.js')>(
        './productImage.js',
      );
    vi.mocked(prepareProductImage).mockImplementation(
      actual.prepareProductImage,
    );
    // Alguns seletores de arquivo do Android deixam escolher qualquer
    // arquivo, apesar do accept.
    const { user, container } = renderModal({ applyAccept: false });

    await user.upload(
      getFileInputs(container).gallery,
      new File(['%PDF'], 'nota.pdf', { type: 'application/pdf' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      NOT_AN_IMAGE_MESSAGE,
    );
    expect(
      screen.queryByRole('img', { name: previewName }),
    ).not.toBeInTheDocument();
    expect(createProduct).not.toHaveBeenCalled();
  });

  it('pede outra foto quando o navegador não abre o formato e tira a anterior', async () => {
    const { user, container } = renderModal();
    const { gallery } = getFileInputs(container);
    await user.upload(
      gallery,
      new File(['foto'], 'foto.jpg', { type: 'image/jpeg' }),
    );
    await screen.findByRole('img', { name: previewName });
    vi.mocked(prepareProductImage).mockRejectedValue(
      new ProductImageError(UNREADABLE_IMAGE_MESSAGE),
    );

    await user.upload(
      gallery,
      new File(['heic'], 'foto.heic', { type: 'image/heic' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      UNREADABLE_IMAGE_MESSAGE,
    );
    // "Foto pronta." da foto anterior não pode ficar valendo.
    expect(getPhotoStatus()).toBeEmptyDOMElement();
    expect(
      screen.queryByRole('img', { name: previewName }),
    ).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
  });

  it('libera a prévia anterior ao trocar de foto e a atual ao fechar', async () => {
    vi.mocked(URL.createObjectURL)
      .mockReturnValueOnce('blob:primeira')
      .mockReturnValueOnce('blob:segunda');
    const { user, container, unmount } = renderModal();
    const { camera, gallery } = getFileInputs(container);

    await user.upload(
      camera,
      new File(['1'], 'primeira.jpg', { type: 'image/jpeg' }),
    );
    const preview = await screen.findByRole('img', { name: previewName });
    expect(preview).toHaveAttribute('src', 'blob:primeira');
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();

    await user.upload(
      gallery,
      new File(['2'], 'segunda.jpg', { type: 'image/jpeg' }),
    );
    await waitFor(() => expect(preview).toHaveAttribute('src', 'blob:segunda'));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:primeira');
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith('blob:segunda');

    unmount();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:segunda');
  });
});

describe('ProductModal — recusas do servidor', () => {
  it.each([
    [413, 'File too large', 'A foto é grande demais para o servidor'],
    [
      415,
      'image deve ser um dos formatos: image/jpeg, image/png, image/webp',
      'O servidor não aceitou o formato da foto',
    ],
    [
      400,
      'basePrice must be a positive number',
      'O servidor não aceitou o campo Preço no cartão',
    ],
  ])(
    'explica o erro %i em vez da mensagem genérica',
    async (status, detail, expected) => {
      vi.mocked(createProduct).mockRejectedValue(
        new BackendRequestError(status, '/api/v1/products', detail),
      );
      const { user, container, onSuccess } = renderModal();
      await fillRequiredFields(user, container);
      await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');

      await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(expected);
      // O texto cru do backend (às vezes em inglês) não vai para a tela.
      expect(alert).not.toHaveTextContent(detail);
      expect(alert).not.toHaveTextContent('Erro ao cadastrar produto');
      expect(onSuccess).not.toHaveBeenCalled();
    },
  );
});

describe('ProductModal — campos obrigatórios e preço', () => {
  it('aponta os obrigatórios vazios e liga cada mensagem ao seu campo', async () => {
    const { user } = renderModal();

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    for (const [label, message] of [
      [/Nome/, 'Informe o nome'],
      [/Categoria/, 'Escolha a categoria'],
      [/Preço no cartão/, 'Informe o preço no cartão (preço base)'],
    ] as const) {
      const field = screen.getByLabelText(label);
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveAccessibleDescription(message);
    }
    expect(
      screen.getByRole('button', { name: 'Escolher da galeria' }),
    ).toHaveAccessibleDescription('Adicione uma foto do produto');
    // O preço de custo é opcional: vazio, segue valendo e mostra a dica.
    const costPrice = screen.getByLabelText(/Preço de custo/);
    expect(costPrice).not.toHaveAttribute('aria-invalid');
    expect(costPrice).toHaveAccessibleDescription(
      'Opcional — não aparece no catálogo',
    );
    expect(createProduct).not.toHaveBeenCalled();
  });

  it.each(['0', '0,00', '-5', 'R$ -19,90'])(
    'recusa o preço no cartão %s, que não é maior que zero',
    async (price) => {
      const { user, container } = renderModal();
      await fillRequiredFields(user, container);
      await user.type(screen.getByLabelText(/Preço no cartão/), price);

      await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

      const basePrice = screen.getByLabelText(/Preço no cartão/);
      expect(basePrice).toHaveFocus();
      expect(basePrice).toHaveAccessibleDescription(
        'O preço no cartão precisa ser maior que zero',
      );
      expect(createProduct).not.toHaveBeenCalled();
    },
  );

  it('recusa preço de custo negativo', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    await user.type(screen.getByLabelText(/Preço de custo/), '-1');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(screen.getByLabelText(/Preço de custo/)).toHaveAccessibleDescription(
      'O preço de custo não pode ser negativo',
    );
    expect(createProduct).not.toHaveBeenCalled();
  });

  it('avisa o limite do preço em vez de deixar o backend responder 500', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21.474.836,48');
    await user.type(screen.getByLabelText(/Preço de custo/), '30.000.000');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    for (const label of [/Preço no cartão/, /Preço de custo/]) {
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(
        'O preço máximo é R$ 21.474.836,47',
      );
    }
    expect(createProduct).not.toHaveBeenCalled();
  });

  it('envia o preço no limite em centavos e omite o custo vazio', async () => {
    const { user, container, onSuccess } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21.474.836,47');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith({
      name: 'Café',
      category: 'Alimentos',
      basePrice: 2147483647,
      pixDiscountPercent: undefined,
      costPrice: undefined,
      description: undefined,
      image: expect.any(File),
    });
    expect(onSuccess).toHaveBeenCalled();
  });
});

describe('ProductModal — precificação', () => {
  it('informando o custo e o markup, o produto vai com o preço calculado', async () => {
    const { user, container, onSuccess } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço de custo/), '10,00');
    await user.type(screen.getByLabelText('Markup'), '85');

    expect(screen.getByLabelText(/Preço no cartão/)).toHaveValue('18,50');
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ basePrice: 1850, costPrice: 1000 }),
    );
    expect(onSuccess).toHaveBeenCalled();
  });

  it('com desconto no Pix, manda o percentual, e o preço Pix só aparece calculado', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '20,90');
    await user.click(screen.getByLabelText('Aplicar desconto no Pix'));
    await user.type(screen.getByLabelText(/Desconto \(%\)/), '5');

    expect(
      screen.getByText('Preço no Pix').nextElementSibling,
    ).toHaveTextContent(/R\$.19,86/);
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ basePrice: 2090, pixDiscountPercent: 5 }),
    );
    expect(createProduct).toHaveBeenCalledWith(
      expect.not.objectContaining({ pixPrice: expect.anything() }),
    );
  });

  it('sem desconto no Pix, o cadastro não manda percentual', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ pixDiscountPercent: undefined }),
    );
  });

  it('não envia com o desconto ligado e vazio, e leva o foco ao campo', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    await user.click(screen.getByLabelText('Aplicar desconto no Pix'));

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    const discount = screen.getByLabelText(/Desconto \(%\)/);
    expect(discount).toHaveFocus();
    expect(discount).toHaveAccessibleDescription(
      'Informe o desconto do Pix em porcentagem, como 5 ou 7,5',
    );
    expect(createProduct).not.toHaveBeenCalled();
  });

  it('o erro do desconto some quando ele passa a valer', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    await user.click(screen.getByLabelText('Aplicar desconto no Pix'));
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));
    const message = 'Informe o desconto do Pix em porcentagem, como 5 ou 7,5';
    expect(screen.getByText(message)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Desconto \(%\)/), '7,5');

    expect(screen.queryByText(message)).not.toBeInTheDocument();
  });

  it('pede o custo para calcular o preço pelo markup', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    // Sem custo o markup fica desligado: o custo é digitado, o markup vem
    // depois, e o custo é apagado em seguida.
    expect(screen.getByLabelText('Markup')).toBeDisabled();
    const cost = screen.getByLabelText(/Preço de custo/);
    await user.type(cost, '10,00');
    await user.type(screen.getByLabelText('Markup'), '50');
    await user.clear(cost);
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    const markup = screen.getByLabelText('Markup');
    expect(markup).toHaveFocus();
    expect(markup).toHaveAccessibleDescription(
      'Informe o preço de custo para calcular o preço pelo markup',
    );
    expect(createProduct).not.toHaveBeenCalled();
  });
});

describe('ProductModal — erro some ao corrigir', () => {
  it('a mensagem "Informe o nome" some quando o nome é preenchido', async () => {
    const { user } = renderModal();
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));
    expect(screen.getByText('Informe o nome')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Nome/), 'C');

    expect(screen.queryByText('Informe o nome')).not.toBeInTheDocument();
    const name = screen.getByLabelText(/Nome/);
    expect(name).not.toHaveAttribute('aria-invalid');
    expect(name).not.toHaveAttribute('aria-describedby');
    // Os outros campos seguem marcados até serem corrigidos.
    expect(screen.getByText('Escolha a categoria')).toBeInTheDocument();
  });

  it('o erro do preço fica enquanto o valor ainda não vale', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    const basePrice = screen.getByLabelText(/Preço no cartão/);
    await user.type(basePrice, '0');
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));
    const message = 'O preço no cartão precisa ser maior que zero';

    await user.type(basePrice, ',0');
    expect(screen.getByText(message)).toBeInTheDocument();

    await user.type(basePrice, '5');
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    expect(basePrice).not.toHaveAttribute('aria-invalid');
  });

  it('o erro da categoria some ao escolher uma', async () => {
    const { user } = renderModal();
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    await user.selectOptions(screen.getByLabelText(/Categoria/), 'Bebidas');

    expect(screen.queryByText('Escolha a categoria')).not.toBeInTheDocument();
  });
});

describe('ProductModal — descrição', () => {
  it('é recomendada e explica que aparece no catálogo', () => {
    renderModal();

    expect(
      screen.getByLabelText('Descrição (recomendada)'),
    ).toHaveAccessibleDescription(
      expect.stringContaining('O cliente vê a descrição no catálogo'),
    );
  });
});

describe('ProductModal — descartar o cadastro', () => {
  const confirmName = 'Descartar o cadastro?';

  it('com dados preenchidos, o Esc pergunta antes de descartar', async () => {
    const { user, onClose } = renderModal();
    const name = screen.getByLabelText(/Nome/);
    await user.type(name, 'Café');

    await user.keyboard('{Escape}');

    expect(
      screen.getByRole('alertdialog', { name: confirmName }),
    ).toHaveAccessibleDescription('Os dados preenchidos serão perdidos.');
    // O foco começa na opção que não perde nada.
    const keepEditing = screen.getByRole('button', {
      name: 'Continuar editando',
    });
    expect(keepEditing).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();

    await user.click(keepEditing);

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(name).toHaveValue('Café');
    expect(name).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('um segundo Esc fecha só a pergunta', async () => {
    const { user, onClose } = renderModal();
    await user.type(screen.getByLabelText(/Nome/), 'Café');

    await user.keyboard('{Escape}');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: 'Novo Produto' }),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('o clique fora também pergunta e avisa que a foto vai junto', async () => {
    const { user, container, onClose } = renderModal();
    await user.upload(
      getFileInputs(container).gallery,
      new File(['foto'], 'cafe.png', { type: 'image/png' }),
    );
    const overlay = screen.getByRole('dialog').parentElement!;

    await user.click(overlay);

    expect(
      screen.getByRole('alertdialog', { name: confirmName }),
    ).toHaveAccessibleDescription(
      'Os dados preenchidos e a foto do produto serão perdidos.',
    );

    await user.click(screen.getByRole('button', { name: 'Descartar' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each(['Cancelar', 'Fechar'])(
    '"%s" também pergunta quando há dados',
    async (button) => {
      const { user, onClose } = renderModal();
      await user.type(screen.getByLabelText(/Descrição/), 'Torra média');

      await user.click(screen.getByRole('button', { name: button }));

      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    },
  );

  it('durante o envio não oferece descartar nem fecha', async () => {
    let finishSaving!: () => void;
    vi.mocked(createProduct).mockReturnValue(
      new Promise((resolve) => {
        finishSaving = () => resolve({} as never);
      }),
    );
    const { user, container, onClose, onSuccess } = renderModal();
    await fillRequiredFields(user, container);
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    // O cadastro já está a caminho: "descartar" seria uma promessa falsa.
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeDisabled();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('dialog').parentElement!);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => finishSaving());

    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('sem nada preenchido, fecha direto', async () => {
    const { user, onClose } = renderModal();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('o Tab fica entre os dois botões da pergunta', async () => {
    const { user } = renderModal();
    await user.type(screen.getByLabelText(/Nome/), 'Café');
    await user.keyboard('{Escape}');

    await user.tab();
    expect(screen.getByRole('button', { name: 'Descartar' })).toHaveFocus();
    await user.tab();
    expect(
      screen.getByRole('button', { name: 'Continuar editando' }),
    ).toHaveFocus();
  });

  it('ao descartar, o foco volta para quem abriu o formulário', async () => {
    const user = userEvent.setup();
    render(<ModalWithTrigger />);
    const trigger = screen.getByRole('button', { name: 'Abrir formulário' });
    await user.click(trigger);
    await user.type(screen.getByLabelText(/Nome/), 'Café');

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Descartar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

describe('ProductModal — código de barras (EAN)', () => {
  async function fillPrices(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText(/Preço no cartão/), '21,90');
  }

  it('é opcional e explica que aceita o leitor', () => {
    renderModal();

    const barcode = screen.getByLabelText('Código de barras (EAN)');
    expect(barcode).toHaveAttribute('inputmode', 'numeric');
    expect(barcode).toHaveAccessibleDescription(
      'Opcional — use o leitor ou digite os números',
    );
  });

  it('envia o EAN digitado, sem os espaços', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await fillPrices(user);
    await user.type(
      screen.getByLabelText('Código de barras (EAN)'),
      '789 1033 48102 6',
    );

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ barcode: '7891033481026' }),
    );
  });

  it('o Enter do leitor só preenche o campo, sem enviar o formulário', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await fillPrices(user);

    await user.type(
      screen.getByLabelText('Código de barras (EAN)'),
      '7891033481026{Enter}',
    );

    expect(screen.getByLabelText('Código de barras (EAN)')).toHaveValue(
      '7891033481026',
    );
    expect(createProduct).not.toHaveBeenCalled();
  });

  it('recusa o EAN com o verificador errado e leva o foco até ele', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await fillPrices(user);
    const barcode = screen.getByLabelText('Código de barras (EAN)');
    await user.type(barcode, '7891033481023');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(barcode).toHaveFocus();
    expect(barcode).toHaveAttribute('aria-invalid', 'true');
    expect(barcode).toHaveAccessibleDescription(
      'Código de barras inválido: confira os números',
    );
    expect(createProduct).not.toHaveBeenCalled();
  });

  it('pede só números no tamanho de um EAN', async () => {
    const { user, container } = renderModal();
    await fillRequiredFields(user, container);
    await fillPrices(user);
    await user.type(screen.getByLabelText('Código de barras (EAN)'), '12345');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    expect(
      screen.getByText('Use só números: 8, 12, 13 ou 14 dígitos'),
    ).toBeInTheDocument();
    expect(createProduct).not.toHaveBeenCalled();
  });
});
