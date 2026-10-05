import { act, fireEvent, render, screen } from '@testing-library/react';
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
  vi.useRealTimers();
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

  it('keeps the notice for another 3 seconds when tapped again', async () => {
    // Relógio falso para contar os 3 segundos. Aqui o toque é com fireEvent:
    // o userEvent espera num setTimeout, que trava com o relógio parado.
    vi.useFakeTimers();
    setClipboard({ writeText: vi.fn().mockResolvedValue(undefined) });
    const button = renderCopyButton();

    async function tap() {
      await act(async () => {
        fireEvent.click(button);
      });
    }

    await tap();
    act(() => vi.advanceTimersByTime(2000));
    await tap();
    act(() => vi.advanceTimersByTime(2000));

    // 4 segundos depois do primeiro toque, mas só 2 depois do segundo.
    expect(button).toHaveAccessibleName('Referência copiada');
    act(() => vi.advanceTimersByTime(1000));
    expect(button).toHaveAccessibleName('Copiar referência');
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
