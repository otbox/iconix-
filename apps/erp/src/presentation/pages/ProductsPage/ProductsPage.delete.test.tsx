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
    sellingPrice: 1990,
    costPrice: 1000,
    description: null,
    imageUrl: '',
    imageKey: '',
    isActiveInCatalog: true,
    createdAt: '2026-10-01T12:00:00.000Z',
    updatedAt: '2026-10-01T12:00:00.000Z',
  };
}

const cafe = makeProduct('cafe-id', 'Café Especial');
const cha = makeProduct('cha-id', 'Chá Mate');

// Backend falso: o GET devolve o que sobrou e o DELETE apaga de vez, como o
// real. `deleteGate` segura a resposta do DELETE para ver o "Excluindo...".
function mockBackend({
  deleteStatus = 204,
  deleteGate = Promise.resolve(),
}: { deleteStatus?: number; deleteGate?: Promise<void> } = {}) {
  let stored = [cafe, cha];

  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      if (init?.method !== 'DELETE') return Response.json(stored);

      await deleteGate;
      if (deleteStatus !== 204) {
        return Response.json(
          { message: 'Internal server error' },
          { status: deleteStatus },
        );
      }
      const id = String(input).split('/').pop();
      stored = stored.filter((product) => product.id !== id);
      return new Response(null, { status: 204 });
    });
}

function deleteCalls(fetchSpy: ReturnType<typeof mockBackend>) {
  return fetchSpy.mock.calls.filter(([, init]) => init?.method === 'DELETE');
}

async function openDeleteDialog(productName: string) {
  const user = userEvent.setup();
  render(<ProductsPage />);
  const row = (await screen.findByText(productName)).closest('tr')!;
  const trashButton = within(row).getByRole('button', {
    name: `Excluir ${productName}`,
  });

  await user.click(trashButton);

  return { user, trashButton, dialog: screen.getByRole('alertdialog') };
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
    // A lixeira sumiu com a linha: o foco vai para o título da página.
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
    const { user, dialog, trashButton } =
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
    expect(trashButton).toHaveFocus();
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
});
