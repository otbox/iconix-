import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  formatCentsForInput,
  formatPriceInCents,
  parseReaisToCents,
} from '../../../domain/money/money.js';
import { describeLineCount } from '../../../domain/sale/cart.js';
import {
  calculatePayment,
  PAYMENT_METHOD_LABELS,
  type PaymentResult,
} from '../../../domain/sale/payment.js';
import { Button } from '../../components/Button/Button.js';
import { IconBanknote, IconClose } from '../../components/icons.js';
import { Kbd } from '../../components/Kbd/Kbd.js';
import { keepTabInside } from '../../components/keepTabInside.js';
import { useBarcodeScanner } from '../../hooks/useBarcodeScanner.js';
import styles from './PaymentDialog.module.css';

export type PaymentConfirmation = {
  discountInCents: number;
  receivedInCents: number;
  result: PaymentResult;
};

type PaymentDialogProps = {
  lineCount: number;
  subtotalInCents: number;
  saving: boolean;
  saveError: string | null;
  onConfirm: (payment: PaymentConfirmation) => void;
  onCancel: () => void;
};

/**
 * Pagamento (F4). O Figma só mostra o resultado na venda registrada; este
 * diálogo usa os mesmos campos: Dinheiro, valor recebido e desconto em R$.
 *
 * Checkout rápido: o valor recebido já vem com o total e selecionado, então
 * o Enter confirma em dinheiro exato, e digitar outro valor substitui o
 * preenchido e mostra o troco.
 *
 * Uma leitura do leitor com o pagamento aberto não é valor: os dígitos
 * entrariam no recebido e o Enter confirmaria a venda com um troco absurdo.
 * A leitura é reconhecida pelo intervalo entre os dígitos, desfeita e
 * ignorada, e o diálogo pede para fechar o pagamento antes de ler o item.
 */
export function PaymentDialog({
  lineCount,
  subtotalInCents,
  saving,
  saveError,
  onConfirm,
  onCancel,
}: PaymentDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const receivedRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const receivedId = useId();
  const discountId = useId();
  // null enquanto o operador não mexe no campo: o recebido acompanha o total
  // (dinheiro exato), inclusive quando ele aplica um desconto.
  const [receivedText, setReceivedText] = useState<string | null>(null);
  const [discountText, setDiscountText] = useState('');
  // Leituras ignoradas; muda a cada uma, para o aviso ser anunciado de novo.
  const [ignoredScans, setIgnoredScans] = useState(0);
  // Os campos como estavam antes do 1º dígito de uma possível leitura.
  const fields = useRef({ receivedText, discountText });
  const beforeScan = useRef<{
    receivedText: string | null;
    discountText: string;
  }>({ receivedText: null, discountText: '' });
  useEffect(() => {
    fields.current = { receivedText, discountText };
  });

  useBarcodeScanner({
    onScanStart: () => {
      beforeScan.current = fields.current;
    },
    onScan: () => {
      setReceivedText(beforeScan.current.receivedText);
      setDiscountText(beforeScan.current.discountText);
      setIgnoredScans((count) => count + 1);
      return true;
    },
  });

  // Com o foco no recebido, ele volta selecionado, como o diálogo abre.
  useEffect(() => {
    const received = receivedRef.current;
    if (ignoredScans > 0 && received && document.activeElement === received) {
      received.select();
    }
  }, [ignoredScans]);

  const parsedDiscount = parseReaisToCents(discountText);
  const discountInCents = parsedDiscount ?? 0;
  const exactTotalInCents = calculatePayment({
    subtotalInCents,
    discountInCents,
    receivedInCents: null,
  }).totalInCents;
  const receivedValue = receivedText ?? formatCentsForInput(exactTotalInCents);
  const receivedInCents = parseReaisToCents(receivedValue);
  const result = calculatePayment({
    subtotalInCents,
    discountInCents,
    receivedInCents,
  });

  // Abre com o recebido selecionado: o primeiro dígito já troca o valor.
  useEffect(() => {
    receivedRef.current?.focus();
    receivedRef.current?.select();
  }, []);

  const receivedError =
    receivedValue.trim() !== '' && receivedInCents === null
      ? 'Digite um valor em reais, como 350,00.'
      : null;
  const discountError =
    discountText.trim() !== '' && parsedDiscount === null
      ? 'Digite um valor em reais, como 21,50.'
      : result.discountError;
  const canConfirm =
    result.canConfirm && receivedError === null && discountError === null;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canConfirm || saving || receivedInCents === null) return;
    onConfirm({ discountInCents, receivedInCents, result });
  }

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(event) => {
          if (dialogRef.current) keepTabInside(event, dialogRef.current);
        }}
      >
        <form onSubmit={handleSubmit} noValidate>
          <header className={styles.header}>
            <h2 id={titleId} className={styles.title}>
              Pagamento
            </h2>
            <button
              type="button"
              className={styles.close}
              onClick={onCancel}
              disabled={saving}
              aria-label="Voltar para a sacola"
            >
              <Kbd>ESC</Kbd>
              <IconClose size={18} />
            </button>
          </header>

          <div className={styles.body}>
            <p className={styles.row}>
              <span>Subtotal ({describeLineCount(lineCount)})</span>
              <span className={styles.money}>
                {formatPriceInCents(subtotalInCents)}
              </span>
            </p>

            <div className={styles.row}>
              <span>Tipo de Pagamento</span>
              <span className={styles.method}>
                <IconBanknote size={18} />
                {PAYMENT_METHOD_LABELS.cash}
              </span>
            </div>

            <div className={styles.field}>
              <label htmlFor={receivedId} className={styles.label}>
                Valor recebido (R$)
              </label>
              <input
                ref={receivedRef}
                id={receivedId}
                className={styles.input}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,00"
                value={receivedValue}
                onChange={(event) => setReceivedText(event.target.value)}
                aria-invalid={receivedError !== null}
                aria-describedby={
                  receivedError ? `${receivedId}-error` : undefined
                }
              />
              {receivedError && (
                <p id={`${receivedId}-error`} className={styles.error}>
                  {receivedError}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor={discountId} className={styles.label}>
                Desconto em R$ (opcional)
              </label>
              <input
                id={discountId}
                className={styles.input}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,00"
                value={discountText}
                onChange={(event) => setDiscountText(event.target.value)}
                aria-invalid={discountError !== null}
                aria-describedby={
                  discountError ? `${discountId}-error` : undefined
                }
              />
              {discountError && (
                <p id={`${discountId}-error`} className={styles.error}>
                  {discountError}
                </p>
              )}
            </div>

            <div className={styles.totals}>
              <p className={styles.row}>
                <span>Total</span>
                <span className={styles.total}>
                  {formatPriceInCents(result.totalInCents)}
                </span>
              </p>
              <p className={styles.row} role="status">
                {result.missingInCents > 0 ? (
                  <>
                    <span className={styles.missing}>Falta receber</span>
                    <span className={`${styles.money} ${styles.missing}`}>
                      {formatPriceInCents(result.missingInCents)}
                    </span>
                  </>
                ) : (
                  <>
                    <span>Troco</span>
                    <span className={styles.money}>
                      {formatPriceInCents(result.changeInCents)}
                    </span>
                  </>
                )}
              </p>
            </div>

            {ignoredScans > 0 && (
              <p className={styles.scanNotice} role="alert">
                <span key={ignoredScans}>
                  <strong>Leitura ignorada:</strong> o pagamento está aberto.
                  Confirme a venda ou volte para a sacola (ESC) para passar o
                  item.
                </span>
              </p>
            )}

            {saveError && (
              <p className={styles.saveError} role="alert">
                {saveError}
              </p>
            )}
          </div>

          <footer className={styles.footer}>
            <Button variant="subtle" onClick={onCancel} disabled={saving}>
              <Kbd>ESC</Kbd> Voltar
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={!canConfirm || saving}
            >
              <Kbd tone="light">ENTER</Kbd>
              {saving ? 'Registrando…' : 'Confirmar Venda'}
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
}
