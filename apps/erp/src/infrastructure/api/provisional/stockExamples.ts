// PROVISÓRIO: fornecedores, locais e indicadores da tela Gestão & Estoque do
// Figma, enquanto as rotas de estoque não existem. Só o adaptador de estoque
// (stockApi.ts) lê este arquivo; as telas recebem os dados pelos hooks.
//
// Nenhum produto recebe dado de exemplo pelo nome (#280): um produto real
// com o nome de um exemplo do Figma herdava promoção, marca, fornecedor e NF
// falsos. Sem o dado real, todo produto fica com os padrões de defaults.ts.
//
// Como apagar: quando a rota responder, o adaptador para de usar o exemplo
// dela. Quando todas chegarem, apague a pasta provisional/ e os trechos
// marcados "PROVISÓRIO" nos adaptadores.
import type {
  StockLocation,
  StockSummary,
  Supplier,
} from '../../../domain/stock/stock.types.js';
import type { ExampleDate } from './exampleDates.js';

/** Fornecedores das NFs do Figma (GET /api/v1/suppliers). */
export const EXAMPLE_SUPPLIERS: Supplier[] = [
  { id: 'distrib-eletrica', name: 'Distrib. Elétrica' },
  { id: 'confeccoes-sul', name: 'Confecções Sul' },
  { id: 'torrefacao', name: 'Torrefação' },
  { id: 'techglobal', name: 'TechGlobal' },
  { id: 'officeexpress', name: 'OfficeExpress' },
  { id: 'atelier', name: 'Atelier' },
];

/** Áreas do filtro "Local" (GET /api/v1/stock/locations). */
export const EXAMPLE_LOCATIONS: StockLocation[] = [
  { id: 'corredores', name: 'Corredores' },
  { id: 'araras', name: 'Araras' },
  { id: 'prateleiras', name: 'Prateleiras' },
  { id: 'vitrines', name: 'Vitrines' },
  { id: 'deposito', name: 'Depósito' },
];

/**
 * Indicadores fixos da tela de estoque. As entradas de hoje registradas no
 * navegador somam às do Figma ("+84 unidades", NF-e #4412 e #4409).
 */
export const EXAMPLE_SUMMARY: {
  todayEntries: StockSummary['todayEntries'];
  inventoryAccuracy: number;
  lastCountAt: ExampleDate;
  lastInventoryAt: ExampleDate;
} = {
  todayEntries: { units: 84, invoiceNumbers: ['4412', '4409'] },
  inventoryAccuracy: 98.4,
  lastCountAt: { daysAgo: 0, time: '08:30' },
  lastInventoryAt: { daysAgo: 3, time: '18:00' },
};
