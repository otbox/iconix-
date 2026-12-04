import { describe, expect, it } from 'vitest';
import { parseSupplierForm } from './supplierForm.js';

describe('parseSupplierForm', () => {
  it('aceita o fornecedor sem telefone', () => {
    expect(parseSupplierForm('  Distrib.   Elétrica ', '')).toEqual({
      ok: true,
      input: { name: 'Distrib. Elétrica', phone: null },
    });
  });

  it('aceita o telefone com DDD, parênteses e hífen', () => {
    expect(parseSupplierForm('TechGlobal', '(27) 99999-0000')).toEqual({
      ok: true,
      input: { name: 'TechGlobal', phone: '(27) 99999-0000' },
    });
  });

  it('recusa o nome vazio, como o backend (400)', () => {
    expect(parseSupplierForm('   ', '')).toEqual({
      ok: false,
      errors: { name: 'Informe o nome do fornecedor.' },
    });
  });

  it('recusa o telefone com letras ou curto demais', () => {
    const result = parseSupplierForm('Atelier', '99-abc');
    expect(result.ok).toBe(false);
    expect(!result.ok && result.errors.phone).toMatch(/Telefone inválido/);
  });
});
