import {
  CheckCheck,
  Copy,
  Info,
  Mail,
  MessageSquareText,
  SendHorizontal,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { getButtonClassName } from '../../../../components/Button/buttonClassName.js';
import { CopyButton } from '../../../../components/CopyButton/CopyButton.js';
import { StartChatSheet } from '../../../whatsapp/components/StartChatSheet/StartChatSheet.js';
import {
  buildProductInquiryMessage,
  formatProductReference,
  type ProductInquiry,
} from '../../../whatsapp/productInquiryMessage.js';
import styles from './ProductInquiryCard.module.css';

type ProductInquiryCardProps = {
  /** Nome e código de referência (sem o "#") do produto. */
  product: ProductInquiry;
  /** Tela do Figma: Relógio Simples (normal) ou Caixinha de Som BT (promoção). */
  variant: 'regular' | 'onSale';
  /** Card branco da página do produto. */
  className: string;
};

const COPIED_MESSAGE = 'Referência copiada';

// Card "Falar sobre este produto" da página do produto (US-08). Nas duas
// telas, o botão abre a folha "Iniciar Atendimento", que leva o cliente ao
// WhatsApp da loja com a mensagem pronta.
export function ProductInquiryCard({
  product,
  variant,
  className,
}: ProductInquiryCardProps) {
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const openSheetButtonRef = useRef<HTMLButtonElement>(null);
  const reference = `#${product.referenceCode}`;
  const isOnSale = variant === 'onSale';

  const openSheetButton = (
    <button
      ref={openSheetButtonRef}
      type="button"
      className={getButtonClassName(
        'primary',
        isOnSale ? styles.onSaleCta : styles.regularCta,
      )}
      aria-haspopup="dialog"
      onClick={() => setIsSheetOpen(true)}
    >
      {isOnSale ? (
        <SendHorizontal size={16} />
      ) : (
        <MessageSquareText size={16} />
      )}
      Falar sobre este produto
    </button>
  );

  return (
    <div
      className={`${className} ${styles.card} ${isOnSale ? styles.onSaleCard : ''}`}
    >
      {isOnSale ? (
        <>
          <div className={styles.onSaleHeader}>
            <span className={styles.headerIcon}>
              <MessageSquareText size={18} />
            </span>
            <div>
              <h2 className={styles.onSaleTitle}>
                Atendimento Imediato Loja ES
              </h2>
              <p className={styles.onSaleSubtitle}>
                Tire dúvidas ou reserve seu pedido
              </p>
            </div>
          </div>
          {openSheetButton}
          <p className={styles.onSaleNote}>
            <Info size={16} className={styles.onSaleNoteIcon} />
            <span>
              Ao tocar, uma conversa será iniciada com a mensagem pronta:{' '}
              <strong className={styles.onSaleNoteProduct}>
                &quot;{formatProductReference(product)}&quot;
              </strong>
              .
            </span>
          </p>
          <CopyButton
            text={reference}
            copiedMessage={COPIED_MESSAGE}
            className={getButtonClassName('tonal', styles.onSaleCopy)}
          >
            <Copy size={16} />
            Copiar código {reference}
          </CopyButton>
        </>
      ) : (
        <>
          {openSheetButton}
          <div className={styles.preview}>
            <p className={styles.previewLabel}>
              <span className={styles.previewLabelStart}>
                <Mail size={14} className={styles.previewLabelIcon} />
                Mensagem pré-formatada para o WhatsApp:
              </span>
              Preview
            </p>
            {/* A mesma mensagem da folha, cortada numa linha. O leitor de
                tela lê a mensagem inteira. */}
            <p className={styles.previewField}>
              <q className={styles.previewMessage}>
                {buildProductInquiryMessage(product)}
              </q>
              <CheckCheck size={16} className={styles.previewCheck} />
            </p>
          </div>
          <CopyButton
            text={reference}
            copiedMessage={COPIED_MESSAGE}
            className={styles.regularCopy}
          >
            <Copy size={16} />
            Copiar referência ({reference})
          </CopyButton>
        </>
      )}

      <StartChatSheet
        open={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        returnFocusRef={openSheetButtonRef}
        product={product}
      />
    </div>
  );
}
