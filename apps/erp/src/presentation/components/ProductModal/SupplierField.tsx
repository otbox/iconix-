import { useSuppliers } from '../../../application/supplier/useSuppliers.js';
import styles from './ProductModal.module.css';

interface SupplierFieldProps {
  /** Id do fornecedor; vazio é sem fornecedor. */
  value: string;
  onChange: (supplierId: string) => void;
  /** O nome que o produto já mostra, enquanto a lista carrega. */
  currentName?: string | null;
}

const SUPPLIER_SELECT_ID = 'product-supplier';
const SUPPLIER_HINT_ID = 'product-supplier-hint';

// Fornecedor do produto (#299): um por produto, opcional. Ele vira o padrão
// da entrada por compra na tela de Estoque. O cadastro dos fornecedores fica
// no "Fornecedores" do topo de Produtos.
export function SupplierField({
  value,
  onChange,
  currentName,
}: SupplierFieldProps) {
  const { suppliers, loading, error } = useSuppliers();
  // O fornecedor atual continua entre as opções enquanto a lista não chega
  // (ou se ela falhar): sem ele, o select mostraria "Sem fornecedor".
  const options =
    value && !suppliers.some((supplier) => supplier.id === value)
      ? [{ id: value, name: currentName ?? 'Fornecedor atual' }, ...suppliers]
      : suppliers;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={SUPPLIER_SELECT_ID}>
        Fornecedor <span className={styles.labelNote}>(opcional)</span>
      </label>
      <select
        id={SUPPLIER_SELECT_ID}
        className={styles.select}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={SUPPLIER_HINT_ID}
      >
        <option value="">Sem fornecedor</option>
        {options.map((supplier) => (
          <option key={supplier.id} value={supplier.id}>
            {supplier.name}
          </option>
        ))}
      </select>
      <span id={SUPPLIER_HINT_ID} className={styles.fieldHint}>
        {loading
          ? 'Carregando fornecedores...'
          : error
            ? 'Não foi possível carregar os fornecedores.'
            : 'Vira o fornecedor padrão da entrada por compra no Estoque.'}
      </span>
    </div>
  );
}
