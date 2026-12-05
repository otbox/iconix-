import { useId, useRef, useState } from 'react';
import type {
  RemoveCategoryResult,
  SaveSubcategoryResult,
} from '../../../application/category/useCategoryManager.js';
import type {
  Category,
  Subcategory,
} from '../../../domain/category/category.types.js';
import { Button } from '../Button/Button.js';
import styles from './CategoriesDialog.module.css';

// Mesmo limite do nome da categoria (coluna de 100 caracteres no backend).
const MAX_SUBCATEGORY_NAME_LENGTH = 100;

interface SubcategoriesPanelProps {
  category: Category;
  busyId: string | null;
  onSave: (
    category: Category,
    name: string,
    subcategory?: Subcategory,
  ) => Promise<SaveSubcategoryResult>;
  onRemove: (
    category: Category,
    subcategory: Subcategory,
  ) => Promise<RemoveCategoryResult>;
  onStatus: (text: string) => void;
}

// Subcategorias de uma categoria, abertas pelo "Subcategorias" da linha dela
// no Dialog de categorias: criar, renomear (no lugar do nome) e excluir. O
// Figma não desenha esta tela; segue o visual do resto do Dialog.
export function SubcategoriesPanel({
  category,
  busyId,
  onSave,
  onRemove,
  onStatus,
}: SubcategoriesPanelProps) {
  const inputId = useId();
  const errorId = useId();
  const newNameRef = useRef<HTMLInputElement>(null);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const busy = busyId !== null;

  function describe(result: SaveSubcategoryResult): string | null {
    if (result.status === 'saved') return null;
    if (result.status === 'duplicate') {
      return `Já existe a subcategoria "${result.existing}" em ${category.name}.`;
    }
    return result.message;
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    // O submit do formulário de dentro não pode virar o do Dialog.
    e.stopPropagation();
    if (busy) return;
    const result = await onSave(category, newName);
    setError(describe(result));
    if (result.status === 'saved') {
      setNewName('');
      onStatus(
        `Subcategoria "${result.subcategory.name}" criada em ${category.name}.`,
      );
    }
    newNameRef.current?.focus();
  }

  async function handleRename(subcategory: Subcategory) {
    if (busy) return;
    const result = await onSave(category, editingName, subcategory);
    setError(describe(result));
    if (result.status === 'saved') {
      setEditingId(null);
      onStatus(`Subcategoria renomeada para "${result.subcategory.name}".`);
    }
  }

  async function handleRemove(subcategory: Subcategory) {
    if (busy) return;
    const result = await onRemove(category, subcategory);
    if (result.status === 'removed') {
      setError(null);
      onStatus(`Subcategoria "${subcategory.name}" excluída.`);
      newNameRef.current?.focus();
    } else {
      setError(result.message);
    }
  }

  return (
    <div className={styles.subPanel}>
      <form className={styles.form} onSubmit={handleCreate} noValidate>
        <label className={styles.label} htmlFor={inputId}>
          Nova subcategoria em {category.name}
        </label>
        <div className={styles.createRow}>
          <input
            ref={newNameRef}
            id={inputId}
            type="text"
            autoComplete="off"
            className={styles.input}
            placeholder="Ex: Type-C"
            maxLength={MAX_SUBCATEGORY_NAME_LENGTH}
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              setError(null);
            }}
            {...(error ? { 'aria-describedby': errorId } : {})}
          />
          <Button type="submit" variant="tonal">
            {busyId === 'new' ? 'Criando...' : 'Adicionar'}
          </Button>
        </div>
      </form>

      {error && (
        <span id={errorId} role="alert" className={styles.fieldError}>
          {error}
        </span>
      )}

      {category.subcategories.length === 0 ? (
        <p className={styles.message}>Nenhuma subcategoria ainda.</p>
      ) : (
        <ul
          className={styles.subList}
          aria-label={`Subcategorias de ${category.name}`}
        >
          {category.subcategories.map((subcategory) =>
            editingId === subcategory.id ? (
              <li key={subcategory.id} className={styles.subItem}>
                <input
                  type="text"
                  autoComplete="off"
                  className={styles.input}
                  aria-label={`Novo nome de ${subcategory.name}`}
                  maxLength={MAX_SUBCATEGORY_NAME_LENGTH}
                  value={editingName}
                  autoFocus
                  onChange={(e) => {
                    setEditingName(e.target.value);
                    setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleRename(subcategory);
                    } else if (e.key === 'Escape') {
                      // Desiste só da renomeação, sem fechar o Dialog.
                      e.stopPropagation();
                      setEditingId(null);
                      setError(null);
                    }
                  }}
                />
                <button
                  type="button"
                  className={styles.textBtn}
                  aria-disabled={busy}
                  onClick={() => void handleRename(subcategory)}
                >
                  {busyId === subcategory.id ? 'Salvando...' : 'Salvar'}
                </button>
                <button
                  type="button"
                  className={styles.textBtn}
                  onClick={() => {
                    setEditingId(null);
                    setError(null);
                  }}
                >
                  Cancelar
                </button>
              </li>
            ) : (
              <li key={subcategory.id} className={styles.subItem}>
                <span className={styles.name}>{subcategory.name}</span>
                <button
                  type="button"
                  className={styles.textBtn}
                  aria-label={`Renomear subcategoria ${subcategory.name}`}
                  aria-disabled={busy}
                  onClick={() => {
                    if (busy) return;
                    setEditingId(subcategory.id);
                    setEditingName(subcategory.name);
                    setError(null);
                  }}
                >
                  Renomear
                </button>
                <button
                  type="button"
                  className={styles.removeBtn}
                  aria-label={`Excluir subcategoria ${subcategory.name}`}
                  aria-disabled={busy}
                  onClick={() => void handleRemove(subcategory)}
                >
                  {busyId === subcategory.id ? 'Excluindo...' : 'Excluir'}
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
