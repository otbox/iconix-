import type { NewFiado } from '../../../domain/fiado/fiado.types.js';
import {
  MAX_PRICE_CENTS,
  parsePriceToCents,
} from '../../components/ProductModal/priceInput.js';

export interface FiadoFormValues {
  customerName: string;
  /** Como digitado: "45,90", "R$ 1.200". */
  amount: string;
  /** "AAAA-MM-DD", do campo de data. */
  dueDate: string;
  note: string;
}

export type FiadoFormErrors = Partial<
  Record<'customerName' | 'amount' | 'dueDate', string>
>;

// Os limites e as mensagens são os do backend (CreateFiadoDto), para o
// formulário recusar antes de enviar com o mesmo texto.
export const MAX_CUSTOMER_NAME_LENGTH = 120;
export const MAX_NOTE_LENGTH = 255;

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function emptyFiadoForm(dueDate: string): FiadoFormValues {
  return { customerName: '', amount: '', dueDate, note: '' };
}

function validateAmount(text: string): string | undefined {
  if (!text.trim()) return 'Informe o valor.';
  const cents = parsePriceToCents(text);
  if (cents === undefined) {
    return text.trim().startsWith('-')
      ? 'O valor deve ser maior que zero.'
      : 'Valor inválido. Use o formato 45,90.';
  }
  if (cents <= 0) return 'O valor deve ser maior que zero.';
  if (cents > MAX_PRICE_CENTS) return 'Valor acima do máximo permitido.';
  return undefined;
}

export function validateFiadoForm(values: FiadoFormValues): FiadoFormErrors {
  const errors: FiadoFormErrors = {};
  if (!values.customerName.trim()) {
    errors.customerName = 'Informe o nome do cliente.';
  }
  const amountError = validateAmount(values.amount);
  if (amountError) errors.amount = amountError;
  if (!DATE_KEY.test(values.dueDate)) {
    errors.dueDate = 'Informe a data prevista.';
  }
  return errors;
}

/** O corpo do POST; só chame depois de validateFiadoForm sem erros. */
export function toNewFiado(values: FiadoFormValues): NewFiado {
  const note = values.note.trim();
  return {
    customerName: values.customerName.trim(),
    amount: parsePriceToCents(values.amount) ?? 0,
    dueDate: values.dueDate,
    note: note || null,
  };
}

/** "18/11/2026" a partir de "2026-11-18", sem passar por fuso. */
export function formatDueDate(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  return `${day}/${month}/${year}`;
}
