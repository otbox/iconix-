import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CopyButton } from './CopyButton.js';

function setClipboard(value: unknown) {
  Object.defineProperty(navigator, 'clipboard', {
    value,
    configurable: true,
  });
}

afterEach(() => {
  setClipboard(undefined);
});

function renderCopyButton() {
  render(
    <CopyButton text="#RL-065" copiedMessage="Referência copiada">
      Copiar referência
    </CopyButton>,
  );
  return screen.getByRole('button', { name: 'Copiar referência' });
}

describe('CopyButton', () => {
  it('copies the text and says so on the button and to the screen reader', async () => {
    const user = userEvent.setup();
    // Depois do setup(), que instala uma área de transferência falsa.
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });

    await user.click(renderCopyButton());

    expect(writeText).toHaveBeenCalledWith('#RL-065');
    expect(screen.getByRole('status')).toHaveTextContent('Referência copiada');
    expect(
      screen.getByRole('button', { name: 'Referência copiada' }),
    ).toBeInTheDocument();
  });

  it('shows the text to write down when the browser cannot copy', async () => {
    const user = userEvent.setup();
    setClipboard(undefined);

    await user.click(renderCopyButton());

    expect(screen.getByRole('status')).toHaveTextContent(
      'Não foi possível copiar #RL-065',
    );
  });
});
