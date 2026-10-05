import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { type ShortcutMap, useShortcuts } from './useShortcuts.js';

function Page({
  shortcuts,
  dialogOpen = false,
  enabled,
}: {
  shortcuts: ShortcutMap;
  dialogOpen?: boolean;
  enabled?: boolean;
}) {
  useShortcuts(shortcuts, { enabled });
  return (
    <>
      <input aria-label="Busca" />
      <button type="button">Editar</button>
      <table>
        <tbody>
          <tr tabIndex={0} aria-label="Linha do produto">
            <td>Café</td>
          </tr>
        </tbody>
      </table>
      {dialogOpen && (
        <div role="dialog" aria-modal="true" aria-label="Formulário" />
      )}
    </>
  );
}

describe('useShortcuts', () => {
  it('dispara a tecla F da página e cancela a ação do navegador', async () => {
    const onNew = vi.fn();
    render(<Page shortcuts={{ F6: onNew }} />);

    const event = new KeyboardEvent('keydown', {
      key: 'F6',
      bubbles: true,
      cancelable: true,
    });
    document.body.dispatchEvent(event);

    expect(onNew).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('fica quieto enquanto a pessoa digita num campo', async () => {
    const onNew = vi.fn();
    const onMark = vi.fn();
    render(<Page shortcuts={{ F6: onNew, Space: onMark }} />);

    await userEvent.click(screen.getByRole('textbox', { name: 'Busca' }));
    await userEvent.keyboard('{F6} ');

    expect(onNew).not.toHaveBeenCalled();
    expect(onMark).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Busca' })).toHaveValue(' ');
  });

  it('fica quieto com um diálogo aberto', async () => {
    const onNew = vi.fn();
    render(<Page shortcuts={{ F6: onNew }} dialogOpen />);

    await userEvent.keyboard('{F6}');

    expect(onNew).not.toHaveBeenCalled();
  });

  it('Espaço marca a linha em foco, mas não rouba o Espaço de um botão', async () => {
    const onMark = vi.fn();
    render(<Page shortcuts={{ Space: onMark }} />);

    screen.getByRole('row', { name: 'Linha do produto' }).focus();
    await userEvent.keyboard(' ');
    expect(onMark).toHaveBeenCalledTimes(1);

    screen.getByRole('button', { name: 'Editar' }).focus();
    await userEvent.keyboard(' ');
    expect(onMark).toHaveBeenCalledTimes(1);
  });

  it('ignora Ctrl, Alt e Shift, a tecla segurada e quando está desligado', () => {
    const onPrint = vi.fn();
    const { rerender } = render(<Page shortcuts={{ F8: onPrint }} />);

    fireEvent.keyDown(document.body, { key: 'F8', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'F8', shiftKey: true });
    fireEvent.keyDown(document.body, { key: 'F8', repeat: true });
    expect(onPrint).not.toHaveBeenCalled();

    rerender(<Page shortcuts={{ F8: onPrint }} enabled={false} />);
    fireEvent.keyDown(document.body, { key: 'F8' });
    expect(onPrint).not.toHaveBeenCalled();
  });

  it('usa sempre a função mais nova, sem refazer a escuta', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Page shortcuts={{ F7: first }} />);

    rerender(<Page shortcuts={{ F7: second }} />);
    fireEvent.keyDown(document.body, { key: 'F7' });

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
