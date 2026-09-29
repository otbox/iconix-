import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BackendStatus } from './BackendStatus.js';

describe('BackendStatus', () => {
  it('shows the backend response when the backend is reachable', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Hello World!'),
    );

    render(<BackendStatus />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Verificando conexão com o backend',
    );
    expect(
      await screen.findByText(/Backend conectado — resposta: "Hello World!"/),
    ).toBeInTheDocument();
  });

  it('shows an offline message when the backend cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('Failed to fetch'),
    );
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    render(<BackendStatus />);

    expect(
      await screen.findByText(/Não foi possível conectar ao backend/),
    ).toBeInTheDocument();
    expect(consoleErrorSpy).toHaveBeenCalled();
  });
});
