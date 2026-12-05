import { useState, type KeyboardEvent } from 'react';
import { useProductPromotion } from '../../../application/product/useProductPromotion.js';
import type {
  Product,
  ProductPromotion,
  PromotionType,
} from '../../../domain/product/product.types.js';
import {
  describePromotionStatus,
  previewPromotion,
  regularPrices,
  storeToday,
  validatePromotion,
  type PromotionErrors,
  type PromotionField,
} from '../../../domain/product/promotion.js';
import { Button } from '../Button/Button.js';
import {
  formatCentsForInput,
  parsePercent,
  parsePriceToCents,
  sanitizePriceInput,
} from './priceInput.js';
import styles from './PromotionFields.module.css';

interface PromotionFieldsProps {
  product: Product;
  /** A promoção foi gravada ou encerrada no servidor: a lista recarrega. */
  onChange?: () => void;
}

const IDS = {
  value: 'product-promotion-value',
  startsOn: 'product-promotion-starts-on',
  endsOn: 'product-promotion-ends-on',
} as const satisfies Record<PromotionField, string>;

const priceFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

function formatPrice(cents: number): string {
  return priceFormatter.format(cents / 100);
}

interface PromotionForm {
  type: PromotionType;
  valueText: string;
  startsOn: string;
  endsOn: string;
}

// Abre com a promoção vigente ou agendada; a encerrada (ou nenhuma) abre um
// formulário novo, começando hoje.
function toPromotionForm(promotion: ProductPromotion | null): PromotionForm {
  if (!promotion || promotion.status === 'expired') {
    return {
      type: 'percent',
      valueText: '',
      startsOn: storeToday(),
      endsOn: '',
    };
  }
  return {
    type: promotion.type,
    valueText:
      promotion.type === 'percent'
        ? String(promotion.value)
        : formatCentsForInput(promotion.value),
    startsOn: promotion.startsOn,
    endsOn: promotion.endsOn,
  };
}

function parseValue(form: PromotionForm): number | null {
  if (form.type === 'percent') return parsePercent(form.valueText);
  return parsePriceToCents(form.valueText) ?? null;
}

// Bloco "Promoção" da edição do produto (#244): % ou R$, início, fim, prévia
// do preço final e "Encerrar promoção". Como as fotos adicionais, a promoção
// vai para o servidor na hora, pelo botão do próprio bloco, sem esperar o
// "Salvar alterações". O desconto vale sobre o preço normal já salvo.
export function PromotionFields({ product, onChange }: PromotionFieldsProps) {
  const promo = useProductPromotion(product, onChange);
  const [form, setForm] = useState(() => toPromotionForm(promo.promotion));
  const [errors, setErrors] = useState<PromotionErrors>({});
  const [announcement, setAnnouncement] = useState('');

  const regular = regularPrices(product);
  const value = parseValue(form);
  const validation = validatePromotion(
    { type: form.type, value, startsOn: form.startsOn, endsOn: form.endsOn },
    regular.basePrice,
    product.pixDiscountPercent,
  );
  const preview =
    value !== null && !validation.value
      ? previewPromotion(
          regular.basePrice,
          product.pixDiscountPercent,
          form.type,
          value,
        )
      : null;
  const busy = promo.saving || promo.ending;
  const canEnd =
    promo.promotion !== null && promo.promotion.status !== 'expired';

  // O erro do servidor fica no campo que ele cita; o do formulário, idem.
  const fieldErrors: PromotionErrors = {
    ...errors,
    ...(promo.failure?.field
      ? { [promo.failure.field]: promo.failure.message }
      : {}),
  };
  const blockError =
    promo.failure && !promo.failure.field ? promo.failure : null;

  function update(changes: Partial<PromotionForm>) {
    setForm((current) => ({ ...current, ...changes }));
    setErrors({});
    setAnnouncement('');
    promo.clearFailure();
  }

  async function handleSave() {
    if (busy) return;
    const found = Object.keys(validation) as PromotionField[];
    if (found.length > 0 || value === null) {
      // Nada vai para o servidor: o erro aparece no campo e ele recebe o foco.
      setErrors(validation);
      document.getElementById(IDS[found[0] ?? 'value'])?.focus();
      return;
    }
    const saved = await promo.save({
      type: form.type,
      value,
      startsOn: form.startsOn,
      endsOn: form.endsOn,
    });
    if (saved) setAnnouncement('Promoção salva.');
  }

  async function handleEnd() {
    if (busy) return;
    const ended = await promo.end();
    if (ended) {
      setForm(toPromotionForm(null));
      setErrors({});
      setAnnouncement('Promoção encerrada. O produto voltou ao preço normal.');
    }
  }

  // Enter num campo da promoção salva a promoção, e não o produto (o bloco
  // fica dentro do formulário do produto).
  function handleKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
    if (e.target.type === 'radio') return;
    e.preventDefault();
    void handleSave();
  }

  function describedBy(field: PromotionField, hintId?: string) {
    const ids = [fieldErrors[field] ? `${IDS[field]}-error` : '', hintId ?? '']
      .filter(Boolean)
      .join(' ');
    return ids || undefined;
  }

  return (
    <section
      className={styles.promotion}
      aria-labelledby="product-promotion-title"
      onKeyDown={handleKeyDown}
    >
      <div className={styles.header}>
        <h3 id="product-promotion-title" className={styles.title}>
          Promoção
        </h3>
        {promo.promotion && (
          <span
            className={`${styles.status} ${styles[promo.promotion.status]}`}
          >
            {describePromotionStatus(promo.promotion)}
          </span>
        )}
      </div>

      <fieldset className={styles.typeGroup}>
        <legend className={styles.label}>Tipo de desconto</legend>
        {(
          [
            ['percent', 'Em %'],
            ['fixed', 'Em R$'],
          ] as const
        ).map(([type, label]) => (
          <label key={type} className={styles.typeOption}>
            <input
              type="radio"
              name="product-promotion-type"
              value={type}
              checked={form.type === type}
              onChange={() => update({ type, valueText: '' })}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={IDS.value}>
            Desconto
          </label>
          <div
            className={`${styles.box}${fieldErrors.value ? ` ${styles.invalid}` : ''}`}
          >
            {form.type === 'fixed' && (
              <span className={styles.affix} aria-hidden="true">
                R$
              </span>
            )}
            <input
              id={IDS.value}
              className={styles.input}
              inputMode={form.type === 'percent' ? 'numeric' : 'decimal'}
              autoComplete="off"
              placeholder={form.type === 'percent' ? '20' : '15,00'}
              value={form.valueText}
              aria-invalid={Boolean(fieldErrors.value)}
              aria-describedby={describedBy('value')}
              onChange={(e) =>
                update({ valueText: sanitizePriceInput(e.target.value) })
              }
            />
            {form.type === 'percent' && (
              <span className={styles.affix} aria-hidden="true">
                %
              </span>
            )}
          </div>
          {fieldErrors.value && (
            <span id={`${IDS.value}-error`} className={styles.error}>
              {fieldErrors.value}
            </span>
          )}
        </div>
      </div>

      <div className={styles.row}>
        {(
          [
            ['startsOn', 'Início'],
            ['endsOn', 'Fim'],
          ] as const
        ).map(([field, label]) => (
          <div key={field} className={styles.field}>
            <label className={styles.label} htmlFor={IDS[field]}>
              {label}
            </label>
            <input
              id={IDS[field]}
              type="date"
              className={`${styles.dateInput}${fieldErrors[field] ? ` ${styles.invalid}` : ''}`}
              value={form[field]}
              aria-invalid={Boolean(fieldErrors[field])}
              aria-describedby={describedBy(field)}
              onChange={(e) => update({ [field]: e.target.value })}
            />
            {fieldErrors[field] && (
              <span id={`${IDS[field]}-error`} className={styles.error}>
                {fieldErrors[field]}
              </span>
            )}
          </div>
        ))}
      </div>

      <div className={styles.preview} aria-live="polite">
        <span className={styles.previewTitle}>Prévia do preço final</span>
        {preview ? (
          <span className={styles.previewPrices}>
            <span>
              <s className={styles.previewOld}>
                <span className="visually-hidden">de </span>
                {formatPrice(regular.pixPrice)}
              </s>{' '}
              <strong>{formatPrice(preview.pixPrice)}</strong> no Pix/dinheiro
            </span>
            <span>
              <s className={styles.previewOld}>
                <span className="visually-hidden">de </span>
                {formatPrice(regular.basePrice)}
              </s>{' '}
              <strong>{formatPrice(preview.basePrice)}</strong> no cartão
            </span>
          </span>
        ) : (
          <span className={styles.hint}>
            Informe o desconto para ver o preço final.
          </span>
        )}
      </div>

      {blockError && (
        <p role="alert" className={styles.error}>
          {blockError.message}
        </p>
      )}

      <div className={styles.actions}>
        <Button
          variant="primary"
          onClick={() => void handleSave()}
          disabled={busy}
        >
          {promo.saving ? 'Salvando...' : 'Salvar promoção'}
        </Button>
        {canEnd && (
          <Button
            variant="outline"
            onClick={() => void handleEnd()}
            disabled={busy}
          >
            {promo.ending ? 'Encerrando...' : 'Encerrar promoção'}
          </Button>
        )}
      </div>
      <span className={styles.hint}>
        A promoção é salva na hora, por este botão, e vale sobre o preço salvo
        do produto. Uma promoção nova substitui a anterior.
      </span>
      <span className="visually-hidden" role="status">
        {announcement}
      </span>
    </section>
  );
}
