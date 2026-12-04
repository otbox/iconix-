import type { SupplierInput } from './supplier.types.js';

// Mesmas regras do backend (apps/backend/src/suppliers/dto): nome de até 150
// caracteres, sem espaços sobrando; telefone opcional com dígitos, espaço,
// parênteses, hífen e o "+" do DDI, de 8 a 20 caracteres.
export const MAX_SUPPLIER_NAME_LENGTH = 150;
export const MAX_SUPPLIER_PHONE_LENGTH = 20;
const PHONE_PATTERN = /^\+?[\d\s()-]{8,20}$/;

export interface SupplierFormErrors {
  name?: string;
  phone?: string;
}

export type SupplierFormResult =
  | { ok: true; input: SupplierInput }
  | { ok: false; errors: SupplierFormErrors };

/** Confere e limpa o que foi digitado antes de enviar. */
export function parseSupplierForm(
  rawName: string,
  rawPhone: string,
): SupplierFormResult {
  const name = rawName.trim().replace(/\s+/g, ' ');
  const phone = rawPhone.trim();
  const errors: SupplierFormErrors = {};
  if (!name) errors.name = 'Informe o nome do fornecedor.';
  else if (name.length > MAX_SUPPLIER_NAME_LENGTH)
    errors.name = `O nome pode ter até ${MAX_SUPPLIER_NAME_LENGTH} caracteres.`;
  if (phone && !PHONE_PATTERN.test(phone))
    errors.phone =
      'Telefone inválido. Use de 8 a 20 dígitos, como (27) 99999-0000.';
  if (errors.name || errors.phone) return { ok: false, errors };
  return { ok: true, input: { name, phone: phone || null } };
}
