import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useCategories } from '../../../application/category/useCategories.js';
import styles from './CategoryField.module.css';
// Mesmo visual dos outros campos do formulário de produto.
import formStyles from './ProductModal.module.css';

// Valor da opção que abre a criação; não é uma categoria.
const NEW_CATEGORY_OPTION = '__nova-categoria__';

// O produto guarda o nome da categoria numa coluna de até 100 caracteres
// (apps/backend/src/products/entities/product.entity.ts).
const MAX_CATEGORY_NAME_LENGTH = 100;

interface CategoryFieldProps {
  id: string;
  value: string;
  onChange: (category: string) => void;
  // Erro da validação do formulário, ligado ao campo pelo errorId.
  error?: string;
  errorId: string;
}

type CreationFeedback =
  { kind: 'error'; message: string } | { kind: 'duplicate'; existing: string };

// Campo de categoria do produto: escolhe uma da lista do backend ou, pela
// opção "+ Nova categoria", cria outra sem sair do formulário.
export function CategoryField({
  id,
  value,
  onChange,
  error,
  errorId,
}: CategoryFieldProps) {
  const {
    categories,
    loading,
    error: loadError,
    reload,
    create,
    saving,
  } = useCategories();
  const selectRef = useRef<HTMLSelectElement>(null);
  const newNameRef = useRef<HTMLInputElement>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [feedback, setFeedback] = useState<CreationFeedback | null>(null);
  const [statusText, setStatusText] = useState('');
  // Categoria escolhida antes de abrir a criação, para voltar a ela se a
  // pessoa desistir.
  const valueBeforeCreationRef = useRef('');

  const newNameId = `${id}-new`;
  const feedbackId = `${id}-new-feedback`;
  // Uma categoria fora da lista (a de um produto antigo, na edição) continua
  // aparecendo como a escolhida.
  const options =
    value && !categories.includes(value) ? [value, ...categories] : categories;

  // Enquanto a categoria nova é criada, o produto fica sem categoria: salvar
  // nesse meio-tempo pede para escolher uma, em vez de usar a anterior, que
  // não aparece mais no campo.
  function openCreation() {
    valueBeforeCreationRef.current = value;
    onChange('');
    flushSync(() => {
      setIsCreating(true);
      setNewName('');
      setFeedback(null);
      setStatusText('');
    });
    newNameRef.current?.focus();
  }

  // Fecha a criação e devolve o foco ao campo, que já mostra a categoria.
  function closeCreation(category: string) {
    onChange(category);
    flushSync(() => {
      setIsCreating(false);
      setFeedback(null);
    });
    selectRef.current?.focus();
  }

  function handleSelectChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = e.target.value;
    if (next === NEW_CATEGORY_OPTION) {
      openCreation();
      return;
    }
    setIsCreating(false);
    setFeedback(null);
    setStatusText('');
    onChange(next);
  }

  async function handleCreate() {
    if (saving) return;
    const result = await create(newName);
    if (result.status === 'created') {
      setStatusText(`Categoria "${result.name}" criada e selecionada.`);
      closeCreation(result.name);
    } else if (result.status === 'duplicate') {
      setFeedback({ kind: 'duplicate', existing: result.existing });
    } else {
      setFeedback({ kind: 'error', message: result.message });
    }
  }

  function handleNewNameKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    // O campo fica dentro do formulário do produto: sem isso, o Enter
    // salvaria o produto em vez de criar a categoria.
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleCreate();
    }
  }

  // O Esc desiste só da categoria nova, sem perguntar se o cadastro inteiro
  // deve ser descartado. Fica na caixa toda, e não só no campo do nome, para
  // valer também com o foco nos botões dela.
  function handleNewCategoryKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeCreation(valueBeforeCreationRef.current);
    }
  }

  function handleRetry() {
    reload();
    selectRef.current?.focus();
  }

  return (
    <div className={formStyles.field}>
      <label className={formStyles.label} htmlFor={id}>
        Categoria <span className={formStyles.required}>*</span>
      </label>
      <select
        ref={selectRef}
        id={id}
        className={`${formStyles.select}${error ? ` ${formStyles.error}` : ''}`}
        value={isCreating ? NEW_CATEGORY_OPTION : value}
        onChange={handleSelectChange}
        {...(error
          ? { 'aria-invalid': true, 'aria-describedby': errorId }
          : {})}
      >
        <option value="" disabled>
          {loading ? 'Carregando categorias...' : 'Selecione...'}
        </option>
        {options.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
        {/* Só com a lista carregada: sem ela, não dá para avisar que o nome
            já existe. */}
        {!loading && !loadError && (
          <option value={NEW_CATEGORY_OPTION}>+ Nova categoria</option>
        )}
      </select>
      {/* Sempre na página, como a região da foto: o leitor de tela só
          anuncia a mudança de uma região que já existia. */}
      <span
        role="status"
        className={`${formStyles.fieldHint} ${styles.status}`}
      >
        {statusText}
      </span>
      {error && (
        <span id={errorId} className={formStyles.fieldError}>
          {error}
        </span>
      )}
      {loadError && (
        <div className={styles.loadError}>
          <span role="alert" className={formStyles.fieldError}>
            {loadError}
          </span>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={handleRetry}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {isCreating && (
        <div
          className={styles.newCategory}
          onKeyDown={handleNewCategoryKeyDown}
        >
          <label className={formStyles.label} htmlFor={newNameId}>
            Nome da nova categoria
          </label>
          <input
            ref={newNameRef}
            id={newNameId}
            type="text"
            autoComplete="off"
            className={`${formStyles.input}${feedback ? ` ${formStyles.error}` : ''}`}
            placeholder="Ex: Tênis"
            maxLength={MAX_CATEGORY_NAME_LENGTH}
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              // O aviso era sobre o nome anterior.
              setFeedback(null);
            }}
            onKeyDown={handleNewNameKeyDown}
            {...(feedback
              ? { 'aria-invalid': true, 'aria-describedby': feedbackId }
              : {})}
          />
          {feedback && (
            <span
              id={feedbackId}
              role="alert"
              className={formStyles.fieldError}
            >
              {feedback.kind === 'duplicate'
                ? `Já existe a categoria "${feedback.existing}".`
                : feedback.message}
            </span>
          )}
          <div className={styles.newCategoryActions}>
            {/* Com o nome repetido, usar a existente vira a ação principal. */}
            {feedback?.kind === 'duplicate' && (
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => closeCreation(feedback.existing)}
              >
                Usar "{feedback.existing}"
              </button>
            )}
            {/* Sem disabled durante o envio: o botão desabilitado perderia o
                foco, e a pessoa ficaria sem lugar na tela se a criação
                falhasse. O handleCreate ignora o clique repetido. */}
            <button
              type="button"
              className={
                feedback?.kind === 'duplicate'
                  ? styles.secondaryBtn
                  : styles.primaryBtn
              }
              onClick={() => void handleCreate()}
            >
              {saving ? 'Criando...' : 'Criar categoria'}
            </button>
            {/* O rodapé do formulário também tem um "Cancelar": o nome
                completo diz qual dos dois é este. */}
            <button
              type="button"
              className={styles.secondaryBtn}
              aria-label="Cancelar nova categoria"
              onClick={() => closeCreation(valueBeforeCreationRef.current)}
              disabled={saving}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
