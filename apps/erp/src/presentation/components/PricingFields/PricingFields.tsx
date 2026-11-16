import type { ReactNode } from 'react';
import { sanitizePriceInput } from '../ProductModal/priceInput.js';
import type { PricingApi } from './usePricing.js';
import { getPricingFieldIds, type PricingErrors } from './pricingForm.js';
import styles from './PricingFields.module.css';

const moneyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});
const percentFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatMoney(cents: number): string {
  return moneyFormatter.format(cents / 100);
}

function formatPercent(percent: number): string {
  return `${percentFormatter.format(percent)}%`;
}

// Só dígitos, vírgula e ponto: o markup e o desconto nunca são negativos.
function sanitizePercentInput(value: string): string {
  return value.replace(/[^0-9.,]/g, '');
}

interface PricingFieldsProps {
  pricing: PricingApi;
  errors?: PricingErrors;
  /** Prefixo dos ids dos campos ("product", "stock-movement"). */
  idPrefix: string;
  /** O campo do custo; o painel de entrada tem o seu próprio. */
  showCost?: boolean;
  costLabel?: string;
  costHint?: ReactNode;
  /** Só mostra: custo e preço calculados, sem editar. */
  readOnly?: boolean;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={`${id}-error`} className={styles.fieldError}>
      {message}
    </p>
  );
}

function errorAttributes(id: string, message?: string) {
  return message
    ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` }
    : {};
}

/**
 * Custo, markup e preço (os dois últimos se calculam um ao outro) e o
 * desconto do Pix, com o preço Pix e os lucros calculados na hora. O preço
 * informado é o preço base, o do cartão; o Pix nunca é digitado, só o
 * desconto.
 */
export function PricingFields({
  pricing,
  errors = {},
  idPrefix,
  showCost = true,
  costLabel = 'Preço de custo',
  costHint,
  readOnly = false,
}: PricingFieldsProps) {
  const { state, resolved } = pricing;
  const ids = getPricingFieldIds(idPrefix);
  const pixToggleId = `${idPrefix}-pix-enabled`;
  const hasCost = (resolved.costCents ?? 0) > 0;
  // Sem custo não há markup a mostrar; digitando um (o preço sai dele), o campo
  // continua aberto para a pessoa chegar ao custo.
  const markupDisabled = !readOnly && !hasCost && state.driver === 'price';
  const showPixSummary = resolved.pix && (state.pixEnabled || readOnly);

  return (
    <div className={styles.pricing}>
      {showCost && (
        <div className={styles.field}>
          <label className={styles.label} htmlFor={ids.costPrice}>
            {costLabel}
          </label>
          <div
            className={`${styles.box}${errors.costPrice ? ` ${styles.invalid}` : ''}`}
          >
            <span className={styles.prefix}>R$</span>
            <input
              id={ids.costPrice}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              className={styles.input}
              placeholder="0,00"
              readOnly={readOnly}
              value={state.costText}
              onChange={(e) =>
                pricing.setCost(sanitizePriceInput(e.target.value))
              }
              aria-describedby={
                errors.costPrice
                  ? `${ids.costPrice}-error`
                  : costHint
                    ? `${ids.costPrice}-hint`
                    : undefined
              }
              aria-invalid={errors.costPrice ? true : undefined}
            />
          </div>
          <FieldError id={ids.costPrice} message={errors.costPrice} />
          {!errors.costPrice && costHint && (
            <p id={`${ids.costPrice}-hint`} className={styles.hint}>
              {costHint}
            </p>
          )}
        </div>
      )}

      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={ids.markup}>
            Markup
          </label>
          <div
            className={`${styles.box}${errors.markup ? ` ${styles.invalid}` : ''}`}
          >
            <input
              id={ids.markup}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              className={styles.input}
              placeholder={hasCost ? '0' : '—'}
              disabled={markupDisabled}
              readOnly={readOnly}
              value={resolved.markupText}
              onChange={(e) =>
                pricing.setMarkup(sanitizePercentInput(e.target.value))
              }
              {...errorAttributes(ids.markup, errors.markup)}
            />
            <span className={styles.suffix}>%</span>
          </div>
          <FieldError id={ids.markup} message={errors.markup} />
          {!errors.markup && !hasCost && !readOnly && (
            <p className={styles.hint}>Informe o custo para usar o markup.</p>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={ids.basePrice}>
            Preço no cartão (preço base){' '}
            {!readOnly && (
              <span className={styles.required} aria-hidden="true">
                *
              </span>
            )}
          </label>
          <div
            className={`${styles.box}${errors.basePrice ? ` ${styles.invalid}` : ''}`}
          >
            <span className={styles.prefix}>R$</span>
            <input
              id={ids.basePrice}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              className={styles.input}
              placeholder="0,00"
              readOnly={readOnly}
              value={resolved.priceText}
              onChange={(e) =>
                pricing.setPrice(sanitizePriceInput(e.target.value))
              }
              {...errorAttributes(ids.basePrice, errors.basePrice)}
            />
          </div>
          <FieldError id={ids.basePrice} message={errors.basePrice} />
        </div>
      </div>

      {resolved.profit !== undefined && resolved.baseCents !== undefined && (
        <p className={styles.hint}>
          Lucro no cartão:{' '}
          <strong className={resolved.profit < 0 ? styles.negative : ''}>
            {formatMoney(resolved.profit)}
          </strong>
          {resolved.markupPercent !== null && (
            <> ({formatPercent(resolved.markupPercent)} sobre o custo)</>
          )}
        </p>
      )}

      <fieldset className={styles.pix}>
        <legend className={styles.pixLegend}>Desconto no Pix</legend>
        <label className={styles.toggle} htmlFor={pixToggleId}>
          <input
            id={pixToggleId}
            type="checkbox"
            checked={state.pixEnabled}
            disabled={readOnly}
            onChange={(e) => pricing.setPixEnabled(e.target.checked)}
          />
          Aplicar desconto no Pix
        </label>

        {state.pixEnabled && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor={ids.pixDiscountPercent}>
              Desconto (%)
            </label>
            <div
              className={`${styles.box} ${styles.discountBox}${
                errors.pixDiscountPercent ? ` ${styles.invalid}` : ''
              }`}
            >
              <input
                id={ids.pixDiscountPercent}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                className={styles.input}
                placeholder="5"
                readOnly={readOnly}
                value={state.pixDiscountText}
                onChange={(e) =>
                  pricing.setPixDiscount(sanitizePercentInput(e.target.value))
                }
                {...errorAttributes(
                  ids.pixDiscountPercent,
                  errors.pixDiscountPercent,
                )}
              />
              <span className={styles.suffix}>%</span>
            </div>
            <FieldError
              id={ids.pixDiscountPercent}
              message={errors.pixDiscountPercent}
            />
          </div>
        )}

        {/* O resultado acompanha o que é digitado, e é anunciado a cada
            mudança. */}
        <div role="status" aria-atomic="true">
          {showPixSummary && resolved.pix && (
            <dl className={styles.summary}>
              <div>
                <dt>Preço no Pix</dt>
                <dd>{formatMoney(resolved.pix.pixPrice)}</dd>
              </div>
              <div>
                <dt>Desconto</dt>
                <dd>{formatMoney(resolved.pix.pixDiscountAmount)}</dd>
              </div>
              <div>
                <dt>Markup no Pix</dt>
                <dd>
                  {resolved.pixMarkupPercent !== null
                    ? formatPercent(resolved.pixMarkupPercent)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Lucro no Pix</dt>
                <dd
                  className={
                    resolved.pixProfit !== undefined && resolved.pixProfit < 0
                      ? styles.negative
                      : ''
                  }
                >
                  {resolved.pixProfit !== undefined
                    ? formatMoney(resolved.pixProfit)
                    : '—'}
                </dd>
              </div>
            </dl>
          )}
        </div>
      </fieldset>
    </div>
  );
}
