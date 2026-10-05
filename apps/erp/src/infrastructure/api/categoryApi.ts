import { BackendRequestError, requestBackend } from './backendApi.js';

// Categorias de produto, guardadas e trocadas só pelo nome: é o nome que o
// produto leva no campo `category`.
//
// PROVISÓRIO até a task #92 ("[Back] Cadastro de categorias no backend").
// Enquanto o backend não tem /api/v1/categories, a rota responde 404 e este
// adaptador usa a lista fixa que o cadastro de produto aceita hoje, mais as
// categorias criadas neste navegador. Quando a #92 entrar, o 404 deixa de
// acontecer e tudo o que está marcado como provisório pode ser apagado.
// Contrato esperado da #92: GET devolve [{ id, name }]; POST recebe
// { name } em JSON e devolve { id, name } com 201, ou 409 se o nome já
// existir com outra grafia.
const CATEGORIES_PATH = '/api/v1/categories';

interface CategoryResponse {
  id: string;
  name: string;
}

// Provisório: cópia da lista fixa do backend
// (apps/backend/src/common/constants/product-categories.constant.ts), as
// únicas categorias que o cadastro de produto aceita até a #92.
const PROVISIONAL_CATEGORIES = [
  'Alimentos',
  'Bebidas',
  'Limpeza',
  'Higiene e Beleza',
  'Vestuário',
  'Eletrônicos',
  'Papelaria',
  'Outros',
];

// Provisório: as criadas sem a rota da #92 ficam só neste navegador, e o
// backend recusa um produto com elas até a #92 existir.
const LOCAL_CATEGORIES_KEY = 'iconix.erp.categoriasProvisorias';

function isMissingRoute(error: unknown): boolean {
  return error instanceof BackendRequestError && error.status === 404;
}

// Navegação privada ou dados do site bloqueados fazem o localStorage falhar:
// a lista segue só com as fixas.
function readLocalCategories(): string[] {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(LOCAL_CATEGORIES_KEY) ?? '[]',
    );
    return Array.isArray(saved)
      ? saved.filter((name): name is string => typeof name === 'string')
      : [];
  } catch {
    return [];
  }
}

function saveLocalCategory(name: string): void {
  try {
    localStorage.setItem(
      LOCAL_CATEGORIES_KEY,
      JSON.stringify([...readLocalCategories(), name]),
    );
  } catch {
    // Sem armazenamento, a categoria vale até o formulário fechar.
  }
}

export async function fetchCategories(): Promise<string[]> {
  try {
    const res = await requestBackend(CATEGORIES_PATH);
    const categories = (await res.json()) as CategoryResponse[];
    return categories.map((category) => category.name);
  } catch (err) {
    if (isMissingRoute(err)) {
      return [...PROVISIONAL_CATEGORIES, ...readLocalCategories()];
    }
    throw err;
  }
}

/** Cria a categoria e devolve o nome com que ela ficou guardada. */
export async function createCategory(name: string): Promise<string> {
  try {
    const res = await requestBackend(CATEGORIES_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    const created = (await res.json()) as CategoryResponse;
    return created.name;
  } catch (err) {
    if (isMissingRoute(err)) {
      saveLocalCategory(name);
      return name;
    }
    throw err;
  }
}
