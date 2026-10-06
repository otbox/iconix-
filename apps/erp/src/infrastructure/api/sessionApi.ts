import type {
  Store,
  User,
  WorkSession,
} from '../../domain/session/session.types.js';
import { hasBackendStatus, HTTP_STATUS, requestBackend } from './backendApi.js';

// Usuário do ERP e lojas, que o topo da moldura mostra em todas as páginas.
//
// PROVISÓRIO até o backend ter login e cadastro de lojas (dependências da
// task #130). Enquanto as rotas abaixo respondem 404, este adaptador devolve
// valores fixos (bloco PROVISÓRIO no fim do arquivo). Quando cada rota
// entrar, o 404 deixa de acontecer e os dados reais aparecem sozinhos; aí
// basta apagar o bloco PROVISÓRIO e o desvio `isMissingRoute` de cada função.
//
// Contrato esperado:
// - GET /api/v1/me devolve { "name": "Sergio", "role": "Administrador" }, em
//   que role é o nome do perfil como aparece no topo
// - GET /api/v1/stores devolve [{ "id": "...", "name": "Loja Principal - Centro" }]
const USER_PATH = '/api/v1/me';
const STORES_PATH = '/api/v1/stores';

// A loja escolhida no topo fica só neste navegador: por enquanto a troca é
// visual, nada no ERP muda de loja. Navegação privada ou dados do site
// bloqueados fazem o localStorage falhar, e aí vale a primeira da lista.
const SELECTED_STORE_KEY = 'iconix.erp.lojaSelecionada';

function isMissingRoute(error: unknown): boolean {
  return hasBackendStatus(error, HTTP_STATUS.NOT_FOUND);
}

async function fetchUser(): Promise<User> {
  try {
    const res = await requestBackend(USER_PATH);
    return (await res.json()) as User;
  } catch (err) {
    if (isMissingRoute(err)) return PROVISIONAL_USER;
    throw err;
  }
}

async function fetchStores(): Promise<Store[]> {
  try {
    const res = await requestBackend(STORES_PATH);
    return (await res.json()) as Store[];
  } catch (err) {
    if (isMissingRoute(err)) return PROVISIONAL_STORES;
    throw err;
  }
}

export async function fetchWorkSession(): Promise<WorkSession> {
  const [user, stores] = await Promise.all([fetchUser(), fetchStores()]);
  return { user, stores };
}

export function readSelectedStoreId(): string | null {
  try {
    return localStorage.getItem(SELECTED_STORE_KEY);
  } catch {
    return null;
  }
}

export function saveSelectedStoreId(id: string): void {
  try {
    localStorage.setItem(SELECTED_STORE_KEY, id);
  } catch {
    // Sem armazenamento, a escolha vale até recarregar a página.
  }
}

// ── PROVISÓRIO ──────────────────────────────────────────────────────────
// O usuário é o Sergio, dono da loja, para quem o ERP é feito (o Figma traz
// o operador do caixa). A "Loja Principal - Centro" é a do Figma; as outras
// estão aqui só para o menu de lojas ter o que mostrar. Apagar quando as
// rotas acima existirem.
const PROVISIONAL_USER: User = {
  name: 'Sergio',
  role: 'Administrador',
};

const PROVISIONAL_STORES: Store[] = [
  { id: 'loja-centro', name: 'Loja Principal - Centro' },
  { id: 'loja-praia-do-canto', name: 'Loja Praia do Canto' },
  { id: 'loja-vila-velha', name: 'Loja Shopping Vila Velha' },
];
