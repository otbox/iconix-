import { type FormEvent, useCallback, useId, useRef, useState } from 'react';
import { useFiados } from '../../../application/fiado/useFiados.js';
import type { Fiado } from '../../../domain/fiado/fiado.types.js';
import {
  HTTP_STATUS,
  hasBackendStatus,
} from '../../../infrastructure/api/backendApi.js';
import { Badge } from '../../components/Badge/Badge.js';
import { Button } from '../../components/Button/Button.js';
import {
  StatusToast,
  type ToastMessage,
} from '../../components/StatusToast/StatusToast.js';
import { getTodayKey } from '../../components/StockMovementPanel/stockMovementForm.js';
import { formatCurrency } from '../ProductsPage/productFormat.js';
import {
  emptyFiadoForm,
  type FiadoFormErrors,
  type FiadoFormValues,
  formatDueDate,
  MAX_CUSTOMER_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  toNewFiado,
  validateFiadoForm,
} from './fiadoForm.js';
import styles from './FiadoPage.module.css';

const SAVE_ERROR = 'Não foi possível anotar o fiado. Tente de novo.';
const PAY_ERROR = 'Não foi possível marcar como pago. Tente de novo.';

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

// Tela "Fiado" (#296): o caderninho do balcão. Anota quem levou sem pagar,
// quanto e quando promete pagar; a lista mostra os pendentes, com quem vence
// hoje e quem já atrasou em destaque, e "Marcar como pago" tira da lista.
export function FiadoPage() {
  const { fiados, loading, error, reload, addFiado, payFiado } = useFiados();
  const [values, setValues] = useState<FiadoFormValues>(() =>
    emptyFiadoForm(getTodayKey()),
  );
  const [errors, setErrors] = useState<FiadoFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [notice, setNotice] = useState<ToastMessage | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const ids = {
    name: useId(),
    amount: useId(),
    dueDate: useId(),
    note: useId(),
    formTitle: useId(),
    listTitle: useId(),
  };

  const dismissNotice = useCallback(() => setNotice(null), []);
  // O id troca a cada aviso, para o mesmo texto ser anunciado de novo.
  const showNotice = (text: string) =>
    setNotice((prev) => ({ id: (prev?.id ?? 0) + 1, text }));

  function update(field: keyof FiadoFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    if (field in errors) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validateFiadoForm(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const created = await addFiado(toNewFiado(values));
      setValues(emptyFiadoForm(getTodayKey()));
      showNotice(`Fiado de ${created.customerName} anotado`);
      nameRef.current?.focus();
    } catch (err) {
      // 400 traz a mensagem do backend (a mesma da validação daqui).
      setFormError(
        hasBackendStatus(err, HTTP_STATUS.BAD_REQUEST)
          ? err.message
          : SAVE_ERROR,
      );
    } finally {
      setSaving(false);
    }
  }

  async function handlePay(fiado: Fiado) {
    setPayingId(fiado.id);
    setPayError(null);
    try {
      await payFiado(fiado.id);
      showNotice(`${fiado.customerName} pagou`);
    } catch (err) {
      // Outro aparelho já tirou o fiado: a lista é que estava velha.
      if (hasBackendStatus(err, HTTP_STATUS.NOT_FOUND)) {
        reload();
      } else {
        setPayError(PAY_ERROR);
      }
    } finally {
      setPayingId(null);
    }
  }

  const total = fiados.reduce((sum, fiado) => sum + fiado.amount, 0);
  const overdueCount = fiados.filter((fiado) => fiado.overdue).length;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>
          Fiado
          <span className={styles.titleDot} aria-hidden="true" />
        </h1>
        {!loading && !error && fiados.length > 0 && (
          <p className={styles.stats}>
            <span>{pluralize(fiados.length, 'pendente', 'pendentes')}</span>
            <span aria-hidden="true">•</span>
            <span>{formatCurrency(total)} a receber</span>
            {overdueCount > 0 && (
              <>
                <span aria-hidden="true">•</span>
                <span className={styles.overdueText}>
                  {pluralize(overdueCount, 'atrasado', 'atrasados')}
                </span>
              </>
            )}
          </p>
        )}
      </header>

      <div className={styles.columns}>
        <section className={styles.card} aria-labelledby={ids.formTitle}>
          <h2 id={ids.formTitle} className={styles.cardTitle}>
            Anotar fiado
          </h2>
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <div className={styles.field}>
              <label htmlFor={ids.name} className={styles.label}>
                Cliente
              </label>
              <input
                ref={nameRef}
                id={ids.name}
                className={`${styles.input}${errors.customerName ? ` ${styles.invalid}` : ''}`}
                value={values.customerName}
                maxLength={MAX_CUSTOMER_NAME_LENGTH}
                autoComplete="off"
                aria-invalid={errors.customerName ? true : undefined}
                aria-describedby={
                  errors.customerName ? `${ids.name}-error` : undefined
                }
                onChange={(e) => update('customerName', e.target.value)}
              />
              {errors.customerName && (
                <span id={`${ids.name}-error`} className={styles.fieldError}>
                  {errors.customerName}
                </span>
              )}
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label htmlFor={ids.amount} className={styles.label}>
                  Valor (R$)
                </label>
                <input
                  id={ids.amount}
                  className={`${styles.input} ${styles.money}${errors.amount ? ` ${styles.invalid}` : ''}`}
                  value={values.amount}
                  inputMode="decimal"
                  placeholder="0,00"
                  autoComplete="off"
                  aria-invalid={errors.amount ? true : undefined}
                  aria-describedby={
                    errors.amount ? `${ids.amount}-error` : undefined
                  }
                  onChange={(e) => update('amount', e.target.value)}
                />
                {errors.amount && (
                  <span
                    id={`${ids.amount}-error`}
                    className={styles.fieldError}
                  >
                    {errors.amount}
                  </span>
                )}
              </div>

              <div className={styles.field}>
                <label htmlFor={ids.dueDate} className={styles.label}>
                  Data prevista
                </label>
                <input
                  id={ids.dueDate}
                  type="date"
                  className={`${styles.input}${errors.dueDate ? ` ${styles.invalid}` : ''}`}
                  value={values.dueDate}
                  aria-invalid={errors.dueDate ? true : undefined}
                  aria-describedby={
                    errors.dueDate ? `${ids.dueDate}-error` : undefined
                  }
                  onChange={(e) => update('dueDate', e.target.value)}
                />
                {errors.dueDate && (
                  <span
                    id={`${ids.dueDate}-error`}
                    className={styles.fieldError}
                  >
                    {errors.dueDate}
                  </span>
                )}
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor={ids.note} className={styles.label}>
                Observação <span className={styles.labelNote}>(opcional)</span>
              </label>
              <textarea
                id={ids.note}
                className={`${styles.input} ${styles.textarea}`}
                value={values.note}
                maxLength={MAX_NOTE_LENGTH}
                rows={2}
                onChange={(e) => update('note', e.target.value)}
              />
            </div>

            {formError && (
              <p role="alert" className={styles.formError}>
                {formError}
              </p>
            )}

            <Button type="submit" disabled={saving} className={styles.submit}>
              {saving ? 'Anotando…' : 'Anotar fiado'}
            </Button>
          </form>
        </section>

        <section className={styles.card} aria-labelledby={ids.listTitle}>
          <h2 id={ids.listTitle} className={styles.cardTitle}>
            Pendentes
          </h2>

          {payError && (
            <p role="alert" className={styles.formError}>
              {payError}
            </p>
          )}

          {loading ? (
            <p className={styles.state} role="status">
              Carregando fiados…
            </p>
          ) : error ? (
            <div className={styles.state} role="alert">
              <p>{error}</p>
              <Button variant="outline" onClick={reload}>
                Tentar novamente
              </Button>
            </div>
          ) : fiados.length === 0 ? (
            <p className={styles.state}>Nenhum fiado pendente.</p>
          ) : (
            <ul className={styles.list} aria-label="Fiados pendentes">
              {fiados.map((fiado) => (
                <li
                  key={fiado.id}
                  className={`${styles.item}${fiado.overdue ? ` ${styles.itemOverdue}` : ''}`}
                >
                  <div className={styles.itemMain}>
                    <p className={styles.itemName}>{fiado.customerName}</p>
                    <p className={styles.itemDate}>
                      Para {formatDueDate(fiado.dueDate)}
                      {fiado.overdue && (
                        <Badge variant="critical">Atrasado</Badge>
                      )}
                      {fiado.dueToday && (
                        <Badge variant="attention">Vence hoje</Badge>
                      )}
                    </p>
                    {fiado.note && (
                      <p className={styles.itemNote}>{fiado.note}</p>
                    )}
                  </div>
                  <div className={styles.itemSide}>
                    <span className={styles.itemAmount}>
                      {formatCurrency(fiado.amount)}
                    </span>
                    <Button
                      variant="outline"
                      disabled={payingId === fiado.id}
                      aria-label={`Marcar fiado de ${fiado.customerName} como pago`}
                      onClick={() => handlePay(fiado)}
                    >
                      {payingId === fiado.id ? 'Salvando…' : 'Marcar como pago'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <StatusToast message={notice} onDismiss={dismissNotice} />
    </div>
  );
}
