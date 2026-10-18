import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Dialog } from './Dialog.js';

function DialogExample() {
  const [isOpen, setIsOpen] = useState(false);
  const openButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button ref={openButtonRef} type="button" onClick={() => setIsOpen(true)}>
        Abrir
      </button>
      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        label="Caixa de exemplo"
        returnFocusRef={openButtonRef}
      >
        <div>
          <button type="button" onClick={() => setIsOpen(false)}>
            Fechar
          </button>
          <p>Conteúdo</p>
        </div>
      </Dialog>
    </>
  );
}

describe('Dialog', () => {
  it('opens with the focus on the first control and closes on its button', async () => {
    const user = userEvent.setup();
    render(<DialogExample />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Abrir' }));

    expect(
      screen.getByRole('dialog', { name: 'Caixa de exemplo' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fechar' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Fechar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus();
  });

  it('closes on Esc and gives the focus back to the button that opened it', async () => {
    const user = userEvent.setup();
    render(<DialogExample />);

    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus();

    // Fechada pelo Esc, a caixa abre de novo no toque seguinte.
    await user.click(screen.getByRole('button', { name: 'Abrir' }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('closes on a tap outside the content, but not on the content', async () => {
    const user = userEvent.setup();
    render(<DialogExample />);

    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    await user.click(screen.getByText('Conteúdo'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // O fundo escurecido faz parte do próprio <dialog>.
    await user.click(screen.getByRole('dialog'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus();
  });
});
