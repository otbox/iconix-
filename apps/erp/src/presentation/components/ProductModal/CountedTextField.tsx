import styles from './ProductModal.module.css';

interface CountedTextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  placeholder?: string;
  /** Texto de ajuda; some enquanto há erro, como nos outros campos. */
  hint: string;
  error?: string;
  errorId: string;
  className?: string;
}

// Campo de texto opcional com o contador "12/60" ao lado da ajuda, para a
// pessoa ver o limite antes de esbarrar nele (marca, detalhe, coleção).
export function CountedTextField({
  id,
  label,
  value,
  onChange,
  maxLength,
  placeholder,
  hint,
  error,
  errorId,
  className,
}: CountedTextFieldProps) {
  const hintId = `${id}-hint`;
  const counterId = `${id}-counter`;
  return (
    <div className={`${styles.field}${className ? ` ${className}` : ''}`}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        className={`${styles.input}${error ? ` ${styles.error}` : ''}`}
        placeholder={placeholder}
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${error ? errorId : hintId} ${counterId}`}
      />
      <span className={styles.hintRow}>
        {error ? (
          <span id={errorId} className={styles.fieldError}>
            {error}
          </span>
        ) : (
          <span id={hintId} className={styles.fieldHint}>
            {hint}
          </span>
        )}
        <span id={counterId} className={styles.counter}>
          <span aria-hidden="true">
            {value.length}/{maxLength}
          </span>
          <span className="visually-hidden">
            {value.length} de {maxLength} caracteres
          </span>
        </span>
      </span>
    </div>
  );
}
