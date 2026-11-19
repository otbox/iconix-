import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import {
  type BulkPriceResult,
  useBulkPriceUpdate,
} from '../../../application/product/useBulkPriceUpdate.js';
import {
  adjustPriceByPercent,
  type PriceAdjustmentDirection,
} from '../../../domain/product/priceAdjustment.js';
import { calculatePixPricing } from '../../../domain/product/pricing.js';
import { Button } from '../Button/Button.js';
import { getButtonClassName } from '../Button/buttonClassName.js';
import { Dialog } from '../Dialog/Dialog.js';
import styles from './BulkPriceDialog.module.css';
import {
  type BulkPriceProduct,
  parsePercent,
  validateBulkPrice,
} from './bulkPriceForm.js';

const priceFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

function formatPrice(cents: number) {
  return priceFormatter.format(cents / 100);
}

interface BulkPriceDialogProps {
  products: BulkPriceProduct[];
  /** As linhas marcadas ou, sem nenhuma marcada, as da lista filtrada. */
  scope: 'selected' | 'filtered';
  onClose: () => void;
  /** Algum preço foi salvo; `complete` quando nenhum falhou. */
  onSaved: (savedCount: number, complete: boolean) => void;
}

function describeScope(scope: 'selected' | 'filtered', count: number) {
  const products = count === 1 ? '1 produto' : `${count} produtos`;
  return scope === 'selected'
    ? `Muda o preço (cartão e Pix) de ${products} ${count === 1 ? 'marcado' : 'marcados'}.`
    : `Nenhuma linha marcada: muda o preço (cartão e Pix) de ${products} da lista filtrada.`;
}

// "Reajuste em Lote": o Figma só desenha o botão, então o diálogo é o
// mínimo. A pessoa escolhe aumentar ou reduzir e a porcentagem, confere a
// prévia "de → para" e aplica. Cada preço é salvo no backend; com alguma
// falha, o diálogo fica aberto dizendo quantos foram salvos e quais não.
export function BulkPriceDialog({
  products,
  scope,
  onClose,
  onSaved,
}: BulkPriceDialogProps) {
  const { apply, saving, done } = useBulkPriceUpdate();
  const [direction, setDirection] =
    useState<PriceAdjustmentDirection>('increase');
  const [percentText, setPercentText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<BulkPriceResult | null>(null);
  const percentRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const formId = useId();
  const percentId = useId();
  const errorId = useId();

  const percent = parsePercent(percentText);
  const previewProblem = validateBulkPrice(percent, direction, products);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (previewProblem || percent === null) {
      setError(previewProblem);
      percentRef.current?.focus();
      return;
    }
    const result = await apply(
      products.map((product) => ({
        productId: product.id,
        productName: product.name,
        basePrice: adjustPriceByPercent(product.basePrice, percent, direction),
      })),
    );
    const complete = result.failed.length === 0;
    if (result.saved.length > 0) onSaved(result.saved.length, complete);
    if (!complete) setReport(result);
  }

  // O botão de aplicar sai da tela junto com o formulário: o foco vai para
  // o "Fechar", e o resultado é lido pelo role="alert".
  useEffect(() => {
    if (report) closeRef.current?.focus();
  }, [report]);

  if (report) {
    const total = report.saved.length + report.failed.length;
    return (
      <Dialog
        title="Reajuste em Lote"
        onClose={onClose}
        footer={
          <button
            ref={closeRef}
            type="button"
            className={getButtonClassName('outline')}
            onClick={onClose}
          >
            Fechar
          </button>
        }
      >
        <div className={styles.report} role="alert">
          <p className={styles.reportTitle}>
            {report.saved.length} de {total} preços salvos.
          </p>
          <p>Não foi possível salvar:</p>
          <ul className={styles.failures}>
            {report.failed.map(({ change, reason }) => (
              <li key={change.productId}>
                <strong>{change.productName}</strong>: {reason}
              </li>
            ))}
          </ul>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      title="Reajuste em Lote"
      description={describeScope(scope, products.length)}
      onClose={onClose}
      busy={saving}
      initialFocusRef={percentRef}
      footer={
        <>
          <Button
            variant="outline"
            aria-disabled={saving}
            onClick={() => !saving && onClose()}
          >
            Cancelar
          </Button>
          <Button type="submit" form={formId} aria-disabled={saving}>
            {saving
              ? `Salvando ${Math.min(done + 1, products.length)} de ${products.length}...`
              : 'Aplicar reajuste'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className={styles.form}
        noValidate
        onSubmit={handleSubmit}
      >
        <fieldset className={styles.direction} disabled={saving}>
          <legend className="visually-hidden">Tipo de reajuste</legend>
          {(
            [
              ['increase', 'Aumentar'],
              ['decrease', 'Reduzir'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className={styles.option}>
              <input
                type="radio"
                name="direction"
                value={value}
                checked={direction === value}
                onChange={() => {
                  setDirection(value);
                  setError(null);
                }}
              />
              {label}
            </label>
          ))}
        </fieldset>

        <div className={styles.field}>
          <label htmlFor={percentId} className={styles.label}>
            Porcentagem
          </label>
          <div className={styles.percentWrap}>
            <input
              ref={percentRef}
              id={percentId}
              className={styles.percentInput}
              inputMode="decimal"
              autoComplete="off"
              placeholder="Ex.: 10"
              value={percentText}
              readOnly={saving}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => {
                setPercentText(e.target.value);
                setError(null);
              }}
            />
            <span className={styles.percentSuffix} aria-hidden="true">
              %
            </span>
          </div>
          {error && (
            <p id={errorId} className={styles.error}>
              {error}
            </p>
          )}
        </div>
      </form>

      {/* A prévia acompanha o que é digitado; com a porcentagem inválida,
          o motivo só aparece ao tentar aplicar. */}
      <section aria-label="Prévia do reajuste" className={styles.preview}>
        <h3 className={styles.previewTitle}>Prévia</h3>
        {previewProblem || percent === null ? (
          <p className={styles.previewHint}>
            Informe a porcentagem para ver os preços novos.
          </p>
        ) : (
          <ul className={styles.previewList}>
            {products.map((product) => {
              const newBasePrice = adjustPriceByPercent(
                product.basePrice,
                percent,
                direction,
              );
              return (
                <li key={product.id} className={styles.previewItem}>
                  <span className={styles.previewName}>{product.name}</span>
                  <span className={styles.previewPrices}>
                    <span className={styles.previewLabel}>Cartão</span>{' '}
                    {formatPrice(product.basePrice)}
                    <span aria-hidden="true"> → </span>
                    <span className="visually-hidden"> passa para </span>
                    <strong>{formatPrice(newBasePrice)}</strong>
                  </span>
                  <span className={styles.previewPrices}>
                    <span className={styles.previewLabel}>Pix</span>{' '}
                    {formatPrice(
                      calculatePixPricing(
                        product.basePrice,
                        product.pixDiscountPercent,
                      ).pixPrice,
                    )}
                    <span aria-hidden="true"> → </span>
                    <span className="visually-hidden"> passa para </span>
                    <strong>
                      {formatPrice(
                        calculatePixPricing(
                          newBasePrice,
                          product.pixDiscountPercent,
                        ).pixPrice,
                      )}
                    </strong>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Dialog>
  );
}
