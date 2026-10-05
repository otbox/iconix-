import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Kbd } from '../Kbd/Kbd.js';
import { Button } from './Button.js';

describe('Button', () => {
  it('é um botão comum (type="button") que chama o onClick', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Reajuste em Lote</Button>);

    const button = screen.getByRole('button', { name: 'Reajuste em Lote' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('mostra a tecla de atalho no chip sem repeti-la no nome do botão', () => {
    render(
      <Button shortcut="F6" icon={<svg data-testid="icone" />}>
        Nova Entrada
      </Button>,
    );

    // O nome continua "Nova Entrada"; o atalho vai no aria-keyshortcuts.
    const button = screen.getByRole('button', { name: 'Nova Entrada' });
    expect(button).toHaveAttribute('aria-keyshortcuts', 'F6');
    expect(button).toHaveTextContent('F6');
    expect(screen.getByTestId('icone').parentElement).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('desabilitado não dispara o clique', async () => {
    const onClick = vi.fn();
    render(
      <Button variant="outline" disabled onClick={onClick}>
        Importar
      </Button>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Importar' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Kbd', () => {
  it('é a tecla sozinha ou o chip com a ação, lido como "F2 Catálogo"', () => {
    render(
      <>
        <Kbd>ESC</Kbd>
        <button type="button">
          <Kbd tone="accent" label="Catálogo">
            F2
          </Kbd>
        </button>
      </>,
    );

    expect(screen.getByText('ESC').tagName).toBe('KBD');
    expect(
      screen.getByRole('button', { name: 'F2 Catálogo' }),
    ).toBeInTheDocument();
  });
});
