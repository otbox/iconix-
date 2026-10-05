import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendRequestError } from '../../../infrastructure/api/backendApi.js';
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

// O jsdom não decodifica imagens: aqui a foto passa como veio, e a redução
// em si é testada em productImage.test.ts.
vi.mock('./productImage.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./productImage.js')>()),
  prepareProductImage: vi.fn(),
}));

beforeEach(() => {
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
      screen.getByRole('button', { name: 'Escolher da galeria' }),
    ).toHaveFocus();
    expect(screen.getByText('Imagem é obrigatória')).toBeInTheDocument();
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
    await user.type(screen.getByLabelText(/Preço de venda/), '19,90');

    await user.click(screen.getByRole('button', { name: /Salvar produto/ }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Erro ao cadastrar produto');
    expect(scrollIntoView.mock.contexts).toContain(alert);
    expect(onSuccess).not.toHaveBeenCalled();
  });
});

describe('ProductModal — foto do produto', () => {
  const previewName = 'Prévia da foto do produto';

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
    await user.type(screen.getByLabelText(/Preço de venda/), '19,90');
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
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();
    await user.type(screen.getByLabelText(/Nome/), 'Café');
    await user.selectOptions(screen.getByLabelText(/Categoria/), 'Alimentos');
    await user.type(screen.getByLabelText(/Preço de venda/), '19,90');
    const photo = new File(['foto'], 'foto.jpg', { type: 'image/jpeg' });
    await user.upload(getFileInputs(container).camera, photo);

    expect(status).toHaveTextContent('Preparando a foto');
    const submit = screen.getByRole('button', { name: /Salvar produto/ });
    expect(submit).toBeDisabled();

    await act(async () => finishPreparing(photo));

    expect(submit).toBeEnabled();
    expect(screen.getByRole('status')).toBe(status);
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
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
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
      'sellingPrice must be a positive number',
      'O servidor não aceitou o campo Preço de venda',
    ],
  ])(
    'explica o erro %i em vez da mensagem genérica',
    async (status, detail, expected) => {
      vi.mocked(createProduct).mockRejectedValue(
        new BackendRequestError(status, '/api/v1/products', detail),
      );
      const { user, container, onSuccess } = renderModal();
      await fillRequiredFields(user, container);
      await user.type(screen.getByLabelText(/Preço de venda/), '19,90');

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
