import {
  buildReceiptText,
  buildWhatsAppShareUrl,
} from '../../domain/sale/receipt.js';
import type { RegisteredSale } from '../../domain/sale/sale.types.js';
import { openExternalUrl } from '../../infrastructure/browser/openExternalUrl.js';

/** "Enviar por WhatsApp": abre o WhatsApp com o texto do cupom. */
export function shareReceiptOnWhatsApp(
  sale: RegisteredSale,
  storeBrand: string,
): Promise<void> {
  const text = buildReceiptText(sale, storeBrand);
  return openExternalUrl(buildWhatsAppShareUrl(text));
}
