import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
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

// Formulário com o leitor ligado só dentro dele (scope), como o cadastro de
// produto. O Nome é controlado, como nos formulários do ERP.
function ScopedForm({ onScan }: { onScan: (code: string) => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState('Café');
  useBarcodeScanner({ onScan, scope: formRef });
  return (
    <>
      <form ref={formRef}>
        <input
          aria-label="Nome"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </form>
      <input aria-label="Fora" />
    </>
  );
}

// Como o navegador faz: cada dígito do leitor entra no campo em foco.
function scanInto(field: HTMLInputElement, code: string) {
  act(() => {
    for (const key of code) {
      fireEvent.keyDown(field, { key });
      fireEvent.change(field, { target: { value: field.value + key } });
    }
    fireEvent.keyDown(field, { key: 'Enter' });
  });
}

describe('useBarcodeScanner com scope', () => {
  it('reconhece a leitura dentro de um campo e devolve o campo como estava', () => {
    const onScan = vi.fn();
    render(<ScopedForm onScan={onScan} />);
    const name = screen.getByRole('textbox', { name: 'Nome' });

    scanInto(name as HTMLInputElement, '96385074');

    expect(onScan).toHaveBeenCalledWith('96385074');
    expect(name).toHaveValue('Café');
  });

  it('ignora a leitura fora do scope', () => {
    const onScan = vi.fn();
    render(<ScopedForm onScan={onScan} />);

    scanInto(
      screen.getByRole('textbox', { name: 'Fora' }) as HTMLInputElement,
      '96385074',
    );

    expect(onScan).not.toHaveBeenCalled();
  });
});
