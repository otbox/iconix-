import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ShareButton } from './ShareButton.js';

const shareData = {
  title: 'Casaco de Lã',
  url: 'https://catalogo.test/produtos/00000000-0000-4000-8000-000000000001',
};

function setNavigatorFeature(name: 'share' | 'clipboard', value: unknown) {
  Object.defineProperty(navigator, name, { value, configurable: true });
}

afterEach(() => {
  setNavigatorFeature('share', undefined);
  setNavigatorFeature('clipboard', undefined);
});

function renderShareButton() {
  render(
    <ShareButton label="Compartilhar produto" getShareData={() => shareData} />,
  );
  return screen.getByRole('button', { name: 'Compartilhar produto' });
}

describe('ShareButton', () => {
  it('announces "Link copiado" after copying the link', async () => {
    const user = userEvent.setup();
    setNavigatorFeature('clipboard', {
      writeText: vi.fn().mockResolvedValue(undefined),
    });

    await user.click(renderShareButton());

    expect(screen.getByRole('status')).toHaveTextContent('Link copiado');
  });

  it('shows the link to copy by hand when the browser cannot share or copy', async () => {
    const user = userEvent.setup();
    // O userEvent.setup() instala uma área de transferência falsa; aqui o
    // navegador simulado não tem nenhuma.
    setNavigatorFeature('clipboard', undefined);

    await user.click(renderShareButton());

    const linkField = screen.getByRole('textbox', { name: 'Copie o link' });
    expect(linkField).toHaveValue(shareData.url);
    // O foco vai para o campo, para o leitor de tela anunciar a caixa.
    expect(linkField).toHaveFocus();
  });

  it.each([
    ['the close button', 'Fechar'],
    ['Escape', 'Escape'],
    ['a second tap on share', 'segundo toque'],
  ])('closes the copy box with %s', async (_, action) => {
    const user = userEvent.setup();
    setNavigatorFeature('clipboard', undefined);
    const shareButton = renderShareButton();
    await user.click(shareButton);

    if (action === 'Fechar') {
      await user.click(screen.getByRole('button', { name: 'Fechar' }));
    } else if (action === 'Escape') {
      await user.keyboard('{Escape}');
    } else {
      await user.click(shareButton);
    }

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(shareButton).toHaveFocus();
  });

  it('keeps the screen unchanged when the share sheet is cancelled', async () => {
    const user = userEvent.setup();
    setNavigatorFeature(
      'share',
      vi.fn().mockRejectedValue(new DOMException('cancelado', 'AbortError')),
    );

    await user.click(renderShareButton());

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
