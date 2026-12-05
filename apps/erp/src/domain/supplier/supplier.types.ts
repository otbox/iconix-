// Fornecedor de onde a loja compra (#306/#299), como o backend devolve em
// GET /api/v1/suppliers. Escopo provisório, a confirmar com o Sergio: só o
// nome e um telefone opcional.
export interface Supplier {
  id: string;
  name: string;
  /** Null quando não informado. */
  phone: string | null;
}

/** Corpo do POST e do PATCH /api/v1/suppliers. Telefone null é "sem". */
export interface SupplierInput {
  name: string;
  phone: string | null;
}
