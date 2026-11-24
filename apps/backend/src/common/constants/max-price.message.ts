import type { ValidationArguments } from 'class-validator';
import { INT4_MAX } from './int4.constant.js';

const MAX_PRICE_LABEL = (INT4_MAX / 100).toLocaleString('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// Preços ficam em centavos numa coluna int: acima de INT4_MAX o banco recusa.
// Mesmo limite do ERP (MAX_PRICE_CENTS), para a API e o formulário dizerem o mesmo.
export const maxPriceMessage = ({ property }: ValidationArguments): string =>
  `${property} não pode passar de R$ ${MAX_PRICE_LABEL}.`;
