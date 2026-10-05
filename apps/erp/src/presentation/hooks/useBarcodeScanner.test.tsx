import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useBarcodeScanner } from './useBarcodeScanner.js';

function Page({ onScan }: { onScan: (code: string) => void }) {
  useBarcodeScanner({ onScan });
  return <input aria-label="Preço" />;
}

// O leitor manda cada tecla poucos milissegundos depois da anterior; uma
// pessoa, bem mais devagar. O relógio é controlado pelo teste.
function typeCode(
  target: Element,
  code: string,
  msBetweenKeys: number,
  start = 1_000,
) {
  const now = vi.spyOn(Date, 'now');
  let time = start;
  for (const key of `${code}\n`) {
    now.mockReturnValue(time);
    fireEvent.keyDown(target, { key: key === '\n' ? 'Enter' : key });
    time += msBetweenKeys;
  }
  now.mockRestore();
}

describe('useBarcodeScanner', () => {
  it('reconhece os dígitos rápidos seguidos de Enter em qualquer ponto da página', () => {
    const onScan = vi.fn();
    render(<Page onScan={onScan} />);

    typeCode(document.body, '7891033481023', 10);

    expect(onScan).toHaveBeenCalledWith('7891033481023');
  });

  it('ignora quem digita devagar', () => {
    const onScan = vi.fn();
    render(<Page onScan={onScan} />);

    typeCode(document.body, '7891033481023', 200);

    expect(onScan).not.toHaveBeenCalled();
  });

  it('ignora códigos curtos demais para um código de barras', () => {
    const onScan = vi.fn();
    render(<Page onScan={onScan} />);

    typeCode(document.body, '1234', 10);

    expect(onScan).not.toHaveBeenCalled();
  });

  it('dentro de um campo, a leitura fica com o campo', () => {
    const onScan = vi.fn();
    render(<Page onScan={onScan} />);

    typeCode(
      screen.getByRole('textbox', { name: 'Preço' }),
      '7891033481023',
      10,
    );

    expect(onScan).not.toHaveBeenCalled();
  });
});
