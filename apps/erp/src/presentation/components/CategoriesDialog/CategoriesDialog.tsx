import { useId, useRef, useState } from 'react';
import { useCategoryManager } from '../../../application/category/useCategoryManager.js';
import type { Category } from '../../../domain/category/category.types.js';
import { Button } from '../Button/Button.js';
import { Dialog } from '../Dialog/Dialog.js';
import styles from './CategoriesDialog.module.css';
import { SubcategoriesPanel } from './SubcategoriesPanel.js';

// O produto guarda o nome da categoria numa coluna de até 100 caracteres
// (apps/backend/src/products/entities/product.entity.ts).
const MAX_CATEGORY_NAME_LENGTH = 100;

interface CategoriesDialogProps {
  onClose: () => void;
}

type CreationFeedback =
  { kind: 'error'; message: string } | { kind: 'duplicate'; existing: string };

// Gestão das categorias, aberta pelo "Nova Categoria" do topo de Produtos.
// Cada categoria abre as subcategorias dela pelo "Subcategorias (N)".
// O Figma não desenha esta tela: é o Dialog simples, com o campo de criar em
// cima e a lista embaixo. O backend recusa excluir a categoria que algum
// produto usa, e a mensagem dele diz quantos.
export function CategoriesDialog({ onClose }: CategoriesDialogProps) {
  const {
    categories,
    loading,
    error: loadError,
    reload,
    create,
    saving,
    remove,
    removingId,
    saveSubcategory,
    removeSubcategory,
    busySubcategoryId,
  } = useCategoryManager();
  // Uma categoria aberta por vez, para a lista não crescer demais.
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const inputId = useId();
  const feedbackId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [newName, setNewName] = useState('');
  const [creationFeedback, setCreationFeedback] =
    useState<CreationFeedback | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState('');

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setRemoveError(null);
    const result = await create(newName);
    if (result.status === 'created') {
      setNewName('');
      setCreationFeedback(null);
      setStatusText(`Categoria "${result.name}" criada.`);
    } else if (result.status === 'duplicate') {
      setCreationFeedback({ kind: 'duplicate', existing: result.existing });
    } else {
      setCreationFeedback({ kind: 'error', message: result.message });
    }
    inputRef.current?.focus();
  }

  async function handleRemove(category: Category) {
    if (removingId) return;
    setRemoveError(null);
    setStatusText('');
    const result = await remove(category);
    if (result.status === 'removed') {
      setStatusText(`Categoria "${category.name}" excluída.`);
      // O botão clicado saiu da lista junto com a categoria.
      inputRef.current?.focus();
    } else {
      setRemoveError(result.message);
    }
  }

  return (
    <Dialog
      title="Categorias"
      description="Crie categorias e subcategorias para os produtos ou exclua as que nenhum produto usa."
      onClose={onClose}
      busy={saving || removingId !== null || busySubcategoryId !== null}
      initialFocusRef={inputRef}
      footer={
        <Button variant="outline" onClick={onClose}>
          Fechar
        </Button>
      }
    >
      <form className={styles.form} onSubmit={handleCreate} noValidate>
        <label className={styles.label} htmlFor={inputId}>
          Nova categoria
        </label>
        <div className={styles.createRow}>
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            autoComplete="off"
            className={`${styles.input}${creationFeedback ? ` ${styles.invalid}` : ''}`}
            placeholder="Ex: Tênis"
            maxLength={MAX_CATEGORY_NAME_LENGTH}
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              // O aviso era sobre o nome anterior.
              setCreationFeedback(null);
            }}
            {...(creationFeedback
              ? { 'aria-invalid': true, 'aria-describedby': feedbackId }
              : {})}
          />
          {/* Sem disabled durante o envio, como no CategoryField: o foco não
              se perde, e o handleCreate ignora o clique repetido. */}
          <Button type="submit" variant="primary">
            {saving ? 'Criando...' : 'Criar'}
          </Button>
        </div>
        {creationFeedback && (
          <span id={feedbackId} role="alert" className={styles.fieldError}>
            {creationFeedback.kind === 'duplicate'
              ? `Já existe a categoria "${creationFeedback.existing}".`
              : creationFeedback.message}
          </span>
        )}
      </form>

      {/* Sempre na página: o leitor de tela só anuncia a mudança de uma
          região que já existia. */}
      <p role="status" className={styles.status}>
        {statusText}
      </p>

      {removeError && (
        <p role="alert" className={styles.alert}>
          {removeError}
        </p>
      )}

      {loading && <p className={styles.message}>Carregando categorias...</p>}
      {!loading && loadError && (
        <div className={styles.alert} role="alert">
          <p>{loadError}</p>
          <Button variant="tonal" onClick={reload}>
            Tentar novamente
          </Button>
        </div>
      )}
      {!loading && !loadError && categories.length === 0 && (
        <p className={styles.message}>Nenhuma categoria cadastrada ainda.</p>
      )}
      {!loading && !loadError && categories.length > 0 && (
        <ul className={styles.list} aria-label="Categorias cadastradas">
          {categories.map((category) => {
            const removing = removingId === category.id;
            const expanded = expandedId === category.id;
            const panelId = `subcategorias-${category.id}`;
            return (
              <li key={category.id} className={styles.item}>
                <span className={styles.name}>{category.name}</span>
                <button
                  type="button"
                  className={styles.textBtn}
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => setExpandedId(expanded ? null : category.id)}
                >
                  Subcategorias ({category.subcategories.length})
                </button>
                {/* aria-disabled em vez de disabled: o botão continua
                    focável enquanto exclui, então o foco não se perde se a
                    exclusão for recusada. */}
                <button
                  type="button"
                  className={styles.removeBtn}
                  aria-label={`Excluir categoria ${category.name}`}
                  aria-disabled={removingId !== null}
                  onClick={() => void handleRemove(category)}
                >
                  {removing ? 'Excluindo...' : 'Excluir'}
                </button>
                {expanded && (
                  <div id={panelId} className={styles.subPanelWrap}>
                    <SubcategoriesPanel
                      category={category}
                      busyId={busySubcategoryId}
                      onSave={saveSubcategory}
                      onRemove={removeSubcategory}
                      onStatus={setStatusText}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
