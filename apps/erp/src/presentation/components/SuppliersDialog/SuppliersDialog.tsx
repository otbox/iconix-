import { useId, useRef, useState } from 'react';
import { useSuppliers } from '../../../application/supplier/useSuppliers.js';
import type { Supplier } from '../../../domain/supplier/supplier.types.js';
import {
  MAX_SUPPLIER_NAME_LENGTH,
  MAX_SUPPLIER_PHONE_LENGTH,
  parseSupplierForm,
  type SupplierFormErrors,
} from '../../../domain/supplier/supplierForm.js';
import { Button } from '../Button/Button.js';
import { Dialog } from '../Dialog/Dialog.js';
import styles from './SuppliersDialog.module.css';

interface SuppliersDialogProps {
  onClose: () => void;
}

// Cadastro de fornecedores (#299), aberto pelo "Fornecedores" do topo de
// Produtos. Sem frame da UX: o Dialog simples, como o de Categorias, com o
// formulário em cima (cadastrar ou alterar) e a lista embaixo. O produto
// escolhe o fornecedor no próprio formulário.
export function SuppliersDialog({ onClose }: SuppliersDialogProps) {
  const { suppliers, loading, error, reload, save, saving } = useSuppliers();
  const nameId = useId();
  const phoneId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  // O fornecedor sendo alterado; null é cadastro novo.
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<SupplierFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState('');

  function resetForm() {
    setEditing(null);
    setName('');
    setPhone('');
    setErrors({});
    setSaveError(null);
  }

  function startEditing(supplier: Supplier) {
    setEditing(supplier);
    setName(supplier.name);
    setPhone(supplier.phone ?? '');
    setErrors({});
    setSaveError(null);
    nameRef.current?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const parsed = parseSupplierForm(name, phone);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      nameRef.current?.focus();
      return;
    }
    const result = await save(parsed.input, editing?.id);
    if (result.status === 'error') {
      setSaveError(result.message);
      return;
    }
    setStatusText(
      editing
        ? `Fornecedor "${result.supplier.name}" alterado.`
        : `Fornecedor "${result.supplier.name}" cadastrado.`,
    );
    resetForm();
    nameRef.current?.focus();
  }

  const errorAttributes = (field: keyof SupplierFormErrors) =>
    errors[field]
      ? {
          'aria-invalid': true,
          'aria-describedby': `${field === 'name' ? nameId : phoneId}-error`,
        }
      : {};

  return (
    <Dialog
      title="Fornecedores"
      description="Cadastre de quem a loja compra. O fornecedor do produto vira o padrão da entrada por compra."
      onClose={onClose}
      busy={saving}
      initialFocusRef={nameRef}
      footer={
        <Button variant="outline" onClick={onClose}>
          Fechar
        </Button>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <span className={styles.legend}>
          {editing ? `Alterar ${editing.name}` : 'Novo fornecedor'}
        </span>
        <div className={styles.fields}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor={nameId}>
              Nome
            </label>
            <input
              ref={nameRef}
              id={nameId}
              type="text"
              autoComplete="off"
              className={styles.input}
              placeholder="Ex: Distrib. Elétrica"
              maxLength={MAX_SUPPLIER_NAME_LENGTH}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              {...errorAttributes('name')}
            />
            {errors.name && (
              <span id={`${nameId}-error`} className={styles.fieldError}>
                {errors.name}
              </span>
            )}
          </div>
          <div className={`${styles.field} ${styles.phoneField}`}>
            <label className={styles.label} htmlFor={phoneId}>
              Telefone (opcional)
            </label>
            <input
              id={phoneId}
              type="tel"
              autoComplete="off"
              className={styles.input}
              placeholder="(27) 99999-0000"
              maxLength={MAX_SUPPLIER_PHONE_LENGTH}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              {...errorAttributes('phone')}
            />
            {errors.phone && (
              <span id={`${phoneId}-error`} className={styles.fieldError}>
                {errors.phone}
              </span>
            )}
          </div>
        </div>
        <div className={styles.actions}>
          {editing && (
            <Button variant="outline" onClick={resetForm}>
              Cancelar
            </Button>
          )}
          <Button type="submit" variant="primary">
            {saving ? 'Salvando...' : editing ? 'Salvar' : 'Cadastrar'}
          </Button>
        </div>
        {saveError && (
          <span role="alert" className={styles.fieldError}>
            {saveError}
          </span>
        )}
      </form>

      <p role="status" className={styles.status}>
        {statusText}
      </p>

      {loading && <p className={styles.message}>Carregando fornecedores...</p>}
      {!loading && error && (
        <div className={styles.alert} role="alert">
          <p>{error}</p>
          <Button variant="tonal" onClick={reload}>
            Tentar novamente
          </Button>
        </div>
      )}
      {!loading && !error && suppliers.length === 0 && (
        <p className={styles.message}>Nenhum fornecedor cadastrado ainda.</p>
      )}
      {!loading && !error && suppliers.length > 0 && (
        <ul className={styles.list} aria-label="Fornecedores cadastrados">
          {suppliers.map((supplier) => (
            <li key={supplier.id} className={styles.item}>
              <span className={styles.itemText}>
                <span className={styles.name}>{supplier.name}</span>
                <span className={styles.phone}>
                  {supplier.phone ?? 'Sem telefone'}
                </span>
              </span>
              <button
                type="button"
                className={styles.editBtn}
                aria-label={`Alterar fornecedor ${supplier.name}`}
                onClick={() => startEditing(supplier)}
              >
                Alterar
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
