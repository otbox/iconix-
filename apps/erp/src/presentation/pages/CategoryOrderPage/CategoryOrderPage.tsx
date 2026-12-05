import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useCategoryOrder } from '../../../application/category/useCategoryOrder.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { Button } from '../../components/Button/Button.js';
import styles from './CategoryOrderPage.module.css';

type Feedback = { kind: 'success' | 'error'; message: string } | null;

// Botão que deve receber o foco depois de mover: o mesmo botão da categoria
// movida, que mudou de linha.
type FocusTarget = { id: string; direction: 'up' | 'down' };

// PROVISÓRIO (a confirmar com o PO): a ordem das categorias no catálogo fica
// numa tela própria, aberta pelo atalho "Ordem das categorias" de Produtos &
// Preços (o ERP ainda não tem Configurações). Sem frame da UX: segue o
// cabeçalho e os botões das outras telas do ERP. Subir e descer são botões,
// para funcionar no teclado e no toque; nada vai para o backend até
// "Salvar ordem".
export function CategoryOrderPage() {
  const {
    categories,
    loading,
    loadError,
    reload,
    dirty,
    saving,
    move,
    discard,
    save,
  } = useCategoryOrder();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const focusTarget = useRef<FocusTarget | null>(null);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());

  // Depois que a lista muda, devolve o foco ao botão da categoria movida. Na
  // ponta da lista ele fica desabilitado: o foco vai para o outro botão.
  useEffect(() => {
    const target = focusTarget.current;
    if (!target) return;
    focusTarget.current = null;
    const opposite = target.direction === 'up' ? 'down' : 'up';
    const button = buttonRefs.current.get(`${target.id}:${target.direction}`);
    const fallback = buttonRefs.current.get(`${target.id}:${opposite}`);
    (button && !button.disabled ? button : fallback)?.focus();
  }, [categories]);

  function handleMove(index: number, direction: 'up' | 'down') {
    const category = categories[index];
    move(index, direction === 'up' ? -1 : 1);
    setFeedback(null);
    focusTarget.current = { id: category.id, direction };
  }

  async function handleSave() {
    if (saving || !dirty) return;
    setFeedback(null);
    const result = await save();
    if (result.status === 'error') {
      setFeedback({ kind: 'error', message: result.message });
    } else {
      setFeedback({
        kind: 'success',
        message: 'Ordem salva. O catálogo já mostra as categorias nesta ordem.',
      });
    }
  }

  function handleDiscard() {
    discard();
    setFeedback(null);
  }

  function registerButton(key: string) {
    return (button: HTMLButtonElement | null) => {
      if (button) buttonRefs.current.set(key, button);
      else buttonRefs.current.delete(key);
    };
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <nav aria-label="Trilha">
          <ol className={styles.breadcrumb}>
            <li>
              <Link to={ROUTE_PATHS.products} className={styles.crumbLink}>
                Produtos &amp; Preços
              </Link>
            </li>
            <li aria-current="page">Ordem das categorias</li>
          </ol>
        </nav>
        <h1 className={styles.title}>Ordem das categorias</h1>
        <p className={styles.description}>
          A ordem dos chips e das seções de categoria no catálogo. Use subir e
          descer e depois salve; as categorias que não têm posição ficam no fim,
          em ordem alfabética.
        </p>
      </header>

      {/* Sempre na página: o leitor de tela só anuncia a mudança de uma
          região que já existia. */}
      <p role="status" className={styles.status}>
        {feedback?.kind === 'success' ? feedback.message : ''}
      </p>
      {feedback?.kind === 'error' && (
        <p role="alert" className={styles.alert}>
          {feedback.message}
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
        <>
          <ol
            className={styles.list}
            aria-label="Categorias na ordem do catálogo"
            aria-busy={saving}
          >
            {categories.map((category, index) => (
              <li key={category.id} className={styles.item}>
                <span className={styles.position} aria-hidden="true">
                  {index + 1}
                </span>
                <span className={styles.name}>{category.name}</span>
                <span className={styles.moveButtons}>
                  <button
                    ref={registerButton(`${category.id}:up`)}
                    type="button"
                    className={styles.moveBtn}
                    aria-label={`Subir ${category.name}`}
                    disabled={index === 0 || saving}
                    onClick={() => handleMove(index, 'up')}
                  >
                    <span aria-hidden="true">↑</span>
                  </button>
                  <button
                    ref={registerButton(`${category.id}:down`)}
                    type="button"
                    className={styles.moveBtn}
                    aria-label={`Descer ${category.name}`}
                    disabled={index === categories.length - 1 || saving}
                    onClick={() => handleMove(index, 'down')}
                  >
                    <span aria-hidden="true">↓</span>
                  </button>
                </span>
              </li>
            ))}
          </ol>

          <div className={styles.actions}>
            <Button
              variant="outline"
              disabled={!dirty || saving}
              onClick={handleDiscard}
            >
              Desfazer mudanças
            </Button>
            <Button
              variant="primary"
              disabled={!dirty || saving}
              onClick={() => void handleSave()}
            >
              {saving ? 'Salvando...' : 'Salvar ordem'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
