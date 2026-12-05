import {
  Clock,
  Copy,
  MessageSquareText,
  SendHorizontal,
  X,
} from 'lucide-react';
import { type RefObject, useState } from 'react';
import { getButtonClassName } from '../../../../components/Button/buttonClassName.js';
import { CopyButton } from '../../../../components/CopyButton/CopyButton.js';
import { Dialog } from '../../../../components/Dialog/Dialog.js';
import { useStoreInfo } from '../../../store/hooks/useStoreInfo.js';
import { formatServiceHours } from '../../../store/storeHours.js';
import {
  buildProductInquiryMessage,
  type ProductInquiry,
} from '../../productInquiryMessage.js';
import { openWhatsAppChat } from '../../whatsAppLink.js';
import styles from './StartChatSheet.module.css';

const MESSAGE_SENT_NOTICE =
  'Abrimos o WhatsApp com a sua mensagem. É só tocar em enviar.';

type StartChatSheetProps = {
  open: boolean;
  onClose: () => void;
  /** Botão que abriu a folha: o foco volta para ele ao fechar. */
  returnFocusRef: RefObject<HTMLElement | null>;
  product: ProductInquiry;
};

// Folha "Iniciar Atendimento" do Figma, aberta pelo "Falar sobre este
// produto": mostra a mensagem pronta e leva o cliente à conversa com a loja.
export function StartChatSheet({
  open,
  onClose,
  returnFocusRef,
  product,
}: StartChatSheetProps) {
  // Link da conversa depois de tocar em "Enviar Mensagem", para o caso de o
  // navegador não abrir a aba sozinho (como no "Pedir" do carrinho).
  const [whatsAppUrl, setWhatsAppUrl] = useState<string | null>(null);
  const message = buildProductInquiryMessage(product);
  const storeInfo = useStoreInfo();
  const serviceHours = storeInfo && formatServiceHours(storeInfo.openingHours);

  // Ao reabrir, a folha volta ao começo, sem o aviso da vez anterior.
  function close() {
    setWhatsAppUrl(null);
    onClose();
  }

  // Chamada dentro do clique: fora de um gesto do cliente, o navegador
  // bloqueia a aba nova. A folha fica aberta com o aviso e o link de reserva.
  function sendMessage() {
    setWhatsAppUrl(openWhatsAppChat(message));
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      label="Iniciar Atendimento"
      returnFocusRef={returnFocusRef}
      variant="sheet"
    >
      <div className={styles.content}>
        <span className={styles.handle} />

        <div className={styles.header}>
          <span className={styles.headerIcon}>
            <MessageSquareText size={18} />
          </span>
          <h2 className={styles.title}>Iniciar Atendimento</h2>
          {/* Primeiro controle da folha: recebe o foco ao abrir. */}
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Fechar"
            onClick={close}
          >
            <X size={20} />
          </button>
        </div>

        <p className={styles.intro}>
          Atendimento direto com os vendedores da{' '}
          <strong className={styles.storeName}>Loja ES</strong> via WhatsApp.
        </p>

        <div className={styles.messageCard}>
          <p className={styles.messageLabel}>
            <span className={styles.messageLabelStart}>
              <span className={styles.messageDot} />
              Mensagem pronta
            </span>
            WhatsApp
          </p>
          {/* <q>: as aspas vêm do CSS e não entram no texto da mensagem. */}
          <q className={styles.message}>{message}</q>
        </div>

        <button
          type="button"
          className={getButtonClassName('primary', styles.sendButton)}
          onClick={sendMessage}
        >
          <SendHorizontal size={16} />
          Enviar Mensagem
        </button>
        {/* Região sempre montada: o leitor de tela anuncia quando o texto
            muda. Vazia, não ocupa espaço. */}
        <p role="status" className={styles.sentNotice}>
          {whatsAppUrl && MESSAGE_SENT_NOTICE}
        </p>
        {/* Fora do role="status" para o leitor de tela anunciar só o aviso. */}
        {whatsAppUrl && (
          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={getButtonClassName('outline', styles.fallbackLink)}
          >
            Abrir o WhatsApp
          </a>
        )}

        <CopyButton
          text={`#${product.referenceCode}`}
          copiedMessage="Referência copiada"
          className={styles.copyButton}
        >
          <Copy size={16} />
          Copiar referência do produto
        </CopyButton>

        {/* O horário vem de GET /api/v1/store; sem ele, a linha não aparece. */}
        {serviceHours && (
          <p className={styles.serviceHours}>
            <Clock size={14} className={styles.serviceHoursIcon} />
            <span className={styles.serviceHoursText}>
              Horário de atendimento: {serviceHours}
            </span>
          </p>
        )}
      </div>
    </Dialog>
  );
}
