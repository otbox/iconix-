import { useSubcategoryOptions } from '../../../application/category/useSubcategoryOptions.js';
import styles from './CategoryField.module.css';
// Mesmo visual dos outros campos do formulário de produto.
import formStyles from './ProductModal.module.css';

interface SubcategoryFieldProps {
  id: string;
  /** Categoria escolhida no formulário; sem ela, o campo não aparece. */
  category: string;
  /** Id da subcategoria; vazio é "Sem subcategoria". */
  value: string;
  /** Nome da subcategoria atual do produto, para a edição mostrá-la mesmo
   *  antes de a lista chegar. */
  currentName?: string | null;
  onChange: (subcategoryId: string) => void;
}

// Subcategoria do produto, opcional: só as da categoria escolhida. Quando a
// categoria não tem nenhuma, o campo some e o produto fica só com ela.
export function SubcategoryField({
  id,
  category,
  value,
  currentName,
  onChange,
}: SubcategoryFieldProps) {
  const { subcategoriesOf, loading, error, reload } = useSubcategoryOptions();
  const options = subcategoriesOf(category);
  // A atual do produto continua escolhida mesmo fora da lista (que ainda
  // carrega, ou que a perdeu numa renomeação em outra aba).
  const withCurrent =
    value && !options.some((option) => option.id === value)
      ? [{ id: value, name: currentName ?? 'Subcategoria atual' }, ...options]
      : options;

  if (!category) return null;
  if (error) {
    return (
      <div className={formStyles.field}>
        <div className={styles.loadError}>
          <span role="alert" className={formStyles.fieldError}>
            {error}
          </span>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={reload}
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }
  if (withCurrent.length === 0) return null;

  return (
    <div className={formStyles.field}>
      <label className={formStyles.label} htmlFor={id}>
        Subcategoria
      </label>
      <select
        id={id}
        className={formStyles.select}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">
          {loading ? 'Carregando subcategorias...' : 'Sem subcategoria'}
        </option>
        {withCurrent.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
      <span className={formStyles.fieldHint}>
        Opcional — só as subcategorias de {category}.
      </span>
    </div>
  );
}
