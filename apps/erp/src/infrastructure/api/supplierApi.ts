import type {
  Supplier,
  SupplierInput,
} from '../../domain/supplier/supplier.types.js';
import { requestBackend } from './backendApi.js';

// Fornecedores (#306): só o ERP usa, tudo com login.
const SUPPLIERS_PATH = '/api/v1/suppliers';

function toSupplier({ id, name, phone }: Supplier): Supplier {
  return { id, name, phone: phone ?? null };
}

/** Os fornecedores, em ordem alfabética (o backend já ordena). */
export async function fetchSuppliers(): Promise<Supplier[]> {
  const res = await requestBackend(SUPPLIERS_PATH);
  return ((await res.json()) as Supplier[]).map(toSupplier);
}

export async function createSupplier(input: SupplierInput): Promise<Supplier> {
  const res = await requestBackend(SUPPLIERS_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return toSupplier((await res.json()) as Supplier);
}

export async function updateSupplier(
  id: string,
  input: SupplierInput,
): Promise<Supplier> {
  const res = await requestBackend(
    `${SUPPLIERS_PATH}/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
  return toSupplier((await res.json()) as Supplier);
}
