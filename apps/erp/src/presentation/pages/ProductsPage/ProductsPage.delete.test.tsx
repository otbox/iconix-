import { MemoryRouter } from 'react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '../../../domain/product/product.types.js';
import { BACKEND_BASE_PATH } from '../../../infrastructure/api/backendApi.js';
import { ProductsPage } from './ProductsPage.js';

function makeProduct(id: string, name: string): Product {
  return {
    id,
    name,
    category: 'Alimentos',
    subcategoryId: null,
    subcategory: null,
    basePrice: 2190,
    pixDiscountPercent: 9.13,
    pixDiscountAmount: 200,
    pixPrice: 1990,
    costPrice: 1000,
    minStock: 0,
    description: null,
    imageUrl: '',
    code: 'K7P2Q',
    barcode: null,
    imageKey: '',
    images: [],
    isActiveInCatalog: true,
    isFeatured: false,
    brand: null,
    variant: null,
    collection: null,
    highlights: [],
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
  };
}

const cafe = makeProduct('cafe-id', 'Café Especial');
// Já oculto da loja ("Inativo" na lista).
const cha = { ...makeProduct('cha-id', 'Chá Mate'), isActiveInCatalog: false };

// Backend falso: o GET devolve o que sobrou e o DELETE apaga de vez, como o
// real. `deleteGate` segura a resposta do DELETE para ver o "Excluindo...".
// Com 404, o produto já tinha sido apagado em outro aparelho: a tela ainda o
// mostra, mas ele não volta mais no GET.
function mockBackend({
  deleteStatus = 204,
  deleteGate = Promise.resolve(),
}: { deleteStatus?: 204 | 404 | 500; deleteGate?: Promise<void> } = {}) {
  let stored = [cafe, cha];

  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      if (init?.method !== 'DELETE') return Response.json(stored);

      await deleteGate;
      if (deleteStatus === 500) {
        return Response.json(
          { message: 'Internal server error' },
          { status: 500 },
        );
      }
      const id = String(input).split('/').pop();
      stored = stored.filter((product) => product.id !== id);
      if (deleteStatus === 404) {
        return Response.json(
          { message: `Produto ${id} não encontrado.` },
          { status: 404 },
        );
      }
      return new Response(null, { status: 204 });
    });
}

function deleteCalls(fetchSpy: ReturnType<typeof mockBackend>) {
  return fetchSpy.mock.calls.filter(([, init]) => init?.method === 'DELETE');
}

// "Excluir" fica no menu ⋮ da linha, como no Figma. O foco volta ao ⋮
// quando a confirmação é cancelada.
async function openDeleteDialog(productName: string) {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <ProductsPage />
    </MemoryRouter>,
  );
  const row = (await screen.findByText(productName)).closest('tr')!;
  const moreButton = within(row).getByRole('button', {
    name: `Mais ações para ${productName}`,
  });

  await user.click(moreButton);
  await user.click(screen.getByRole('menuitem', { name: 'Excluir' }));

  return { user, moreButton, dialog: screen.getByRole('alertdialog') };
}

describe('ProductsPage — excluir produto', () => {
  it('opens a confirmation with the product name, the warning and the hide alternative', async () => {
    mockBackend();
    const { user, dialog } = await openDeleteDialog('Café Especial');

    expect(dialog).toHaveAccessibleName('Excluir “Café Especial”?');
    expect(dialog).toHaveAccessibleDescription(/não pode ser desfeita/);
    expect(dialog).toHaveTextContent('Aparece no catálogo');

    // O foco começa no "Cancelar" e o Tab não sai da caixa.
    const cancelButton = within(dialog).getByRole('button', {
      name: 'Cancelar',
    });
    expect(cancelButton).toHaveFocus();
    await user.tab();
    expect(
      within(dialog).getByRole('button', { name: 'Excluir produto' }),
    ).toHaveFocus();
    await user.tab();
    expect(cancelButton).toHaveFocus();
  });

  it('does not suggest hiding from the catalog when the product is already hidden', async () => {
    mockBackend();
    const { dialog } = await openDeleteDialog('Chá Mate');

    expect(dialog).toHaveAccessibleName('Excluir “Chá Mate”?');
    expect(dialog).not.toHaveTextContent('Aparece no catálogo');
  });

  it('deletes the product on confirm: it leaves the list and "Produto excluído" is announced', async () => {
    const fetchSpy = mockBackend();
    const { user, dialog } = await openDeleteDialog('Café Especial');

    await user.click(
      within(dialog).getByRole('button', { name: 'Excluir produto' }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Produto excluído',
    );
    await waitFor(() =>
      expect(screen.queryByText('Café Especial')).not.toBeInTheDocument(),
    );
    expect(await screen.findByText('Chá Mate')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith(
      `${BACKEND_BASE_PATH}/api/v1/products/cafe-id`,
      { method: 'DELETE' },
    );
    // O ⋮ sumiu com a linha: o foco vai para o título da página.
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  it('shows that it is deleting and does not close while the request is pending', async () => {
    let releaseDelete!: () => void;
    mockBackend({
      deleteGate: new Promise<void>((resolve) => (releaseDelete = resolve)),
    });
    const { user, dialog } = await openDeleteDialog('Café Especial');

    await user.click(
      within(dialog).getByRole('button', { name: 'Excluir produto' }),
    );

    const pendingButton = within(dialog).getByRole('button', {
      name: 'Excluindo...',
    });
    expect(pendingButton).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Escape}');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();

    releaseDelete();
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    );
  });

  it.each([
    ['the Cancelar button', 'cancel'],
    ['Escape', 'escape'],
  ])('changes nothing when cancelled with %s', async (_, action) => {
    const fetchSpy = mockBackend();
    const { user, dialog, moreButton } =
      await openDeleteDialog('Café Especial');

    if (action === 'cancel') {
      await user.click(
        within(dialog).getByRole('button', { name: 'Cancelar' }),
      );
    } else {
      await user.keyboard('{Escape}');
    }

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByText('Café Especial')).toBeInTheDocument();
    expect(deleteCalls(fetchSpy)).toHaveLength(0);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(moreButton).toHaveFocus();
  });

  it('shows the error and keeps the product in the list when the backend fails', async () => {
    const fetchSpy = mockBackend({ deleteStatus: 500 });
    const { user, dialog } = await openDeleteDialog('Café Especial');

    await user.click(
      within(dialog).getByRole('button', { name: 'Excluir produto' }),
    );

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Não foi possível excluir o produto. Tente novamente.',
    );
    expect(deleteCalls(fetchSpy)).toHaveLength(1);
    expect(
      within(dialog).getByRole('button', { name: 'Excluir produto' }),
    ).not.toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('Café Especial')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('treats a product already deleted elsewhere (404) as deleted and reloads the list', async () => {
    mockBackend({ deleteStatus: 404 });
    const { user, dialog } = await openDeleteDialog('Café Especial');

    await user.click(
      within(dialog).getByRole('button', { name: 'Excluir produto' }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Produto excluído',
    );
    await waitFor(() =>
      expect(screen.queryByText('Café Especial')).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
