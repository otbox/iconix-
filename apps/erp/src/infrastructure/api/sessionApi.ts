import type {
  CashSession,
  Operator,
  Store,
  WorkSession,
} from '../../domain/session/session.types.js';
import { hasBackendStatus, HTTP_STATUS, requestBackend } from './backendApi.js';

// Operador, lojas, terminal, turno e estado do caixa, que a moldura do ERP
// (topo e menu lateral) mostra em todas as páginas.
//
// PROVISÓRIO até o backend ter login do operador, lojas e turno de caixa
// (dependências da task #130). Enquanto as rotas abaixo respondem 404, este
// adaptador devolve os valores fixos do Figma (bloco PROVISÓRIO no fim do
// arquivo). Quando cada rota entrar, o 404 deixa de acontecer e os dados
// reais aparecem sozinhos; aí basta apagar o bloco PROVISÓRIO e o desvio
// `isMissingRoute` de cada função.
//
// Contrato esperado:
// - GET /api/v1/me devolve { "name": "Carlos", "registration": "4409" }
// - GET /api/v1/stores devolve [{ "id": "...", "name": "Loja Principal - Centro" }]
// - GET /api/v1/cash-sessions/current devolve { "terminal": "01",
//   "shift": "01", "status": "open" | "closed", "pendingSales": 1 }, em que
//   pendingSales conta as vendas do PDV deste terminal ainda não enviadas.
const OPERATOR_PATH = '/api/v1/me';
const STORES_PATH = '/api/v1/stores';
const CASH_SESSION_PATH = '/api/v1/cash-sessions/current';

// A loja escolhida no topo fica só neste navegador: por enquanto a troca é
// visual, nada no ERP muda de loja. Navegação privada ou dados do site
// bloqueados fazem o localStorage falhar, e aí vale a primeira da lista.
const SELECTED_STORE_KEY = 'iconix.erp.lojaSelecionada';

function isMissingRoute(error: unknown): boolean {
  return hasBackendStatus(error, HTTP_STATUS.NOT_FOUND);
}

async function fetchOperator(): Promise<Operator> {
  try {
    const res = await requestBackend(OPERATOR_PATH);
    return (await res.json()) as Operator;
  } catch (err) {
    if (isMissingRoute(err)) return PROVISIONAL_OPERATOR;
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

async function fetchCashSession(): Promise<CashSession> {
  try {
    const res = await requestBackend(CASH_SESSION_PATH);
    return (await res.json()) as CashSession;
  } catch (err) {
    if (isMissingRoute(err)) return PROVISIONAL_CASH_SESSION;
    throw err;
  }
}

export async function fetchWorkSession(): Promise<WorkSession> {
  const [operator, stores, cashSession] = await Promise.all([
    fetchOperator(),
    fetchStores(),
    fetchCashSession(),
  ]);
  return { operator, stores, cashSession };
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
// Valores do Figma (topo e menu lateral das telas desktop Loja ES). As
// lojas além da "Loja Principal - Centro" não existem no Figma: estão aqui só
// para o menu de lojas ter o que mostrar. Apagar quando as rotas acima
// existirem.
const PROVISIONAL_OPERATOR: Operator = {
  name: 'Carlos',
  registration: '4409',
};

const PROVISIONAL_STORES: Store[] = [
  { id: 'loja-centro', name: 'Loja Principal - Centro' },
  { id: 'loja-praia-do-canto', name: 'Loja Praia do Canto' },
  { id: 'loja-vila-velha', name: 'Loja Shopping Vila Velha' },
];

const PROVISIONAL_CASH_SESSION: CashSession = {
  terminal: '01',
  shift: '01',
  status: 'open',
  pendingSales: 1,
};
