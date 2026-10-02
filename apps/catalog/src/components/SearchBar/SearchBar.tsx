import { Search } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useState } from 'react';
import styles from './SearchBar.module.css';

type SearchBarProps = {
  /** Termo buscado atualmente (vem da URL). */
  searchTerm: string;
  onSearch: (searchTerm: string) => void;
};

export function SearchBar({ searchTerm, onSearch }: SearchBarProps) {
  // O texto digitado fica em estado local (campo controlado), para o mesmo
  // campo continuar no DOM e não perder o foco. Quando a busca muda por fora
  // (ex.: "Limpar busca" na vitrine, voltar do navegador), o texto acompanha
  // a URL — a sincronização é feita durante o render, com o padrão do React
  // de guardar o valor anterior da prop.
  const [draft, setDraft] = useState(searchTerm);
  const [previousSearchTerm, setPreviousSearchTerm] = useState(searchTerm);
  // Termo que o próprio campo pediu e que a URL ainda vai refletir. Quando a
  // URL chega com ele, o texto não é sobrescrito: o cliente pode ter
  // continuado a digitar enquanto a navegação acontecia.
  const [requestedSearchTerm, setRequestedSearchTerm] = useState<string | null>(
    null,
  );

  if (searchTerm !== previousSearchTerm) {
    setPreviousSearchTerm(searchTerm);
    setRequestedSearchTerm(null);
    if (searchTerm !== requestedSearchTerm) {
      setDraft(searchTerm);
    }
  }

  function requestSearch(nextSearchTerm: string) {
    // Mesmo trim que a busca aplica antes de ir para a URL.
    setRequestedSearchTerm(nextSearchTerm.trim());
    onSearch(nextSearchTerm);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    requestSearch(draft);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const nextDraft = event.target.value;
    setDraft(nextDraft);

    // O "x" nativo do campo de busca (e apagar tudo) já mostra todos de novo,
    // sem o cliente precisar confirmar a busca vazia.
    if (nextDraft === '' && searchTerm) {
      requestSearch('');
    }
  }

  return (
    <form role="search" className={styles.form} onSubmit={handleSubmit}>
      {/* 20px = --icon-size-md, usado no recuo do texto no CSS. */}
      <Search className={styles.icon} size={20} />
      <input
        type="search"
        name="busca"
        value={draft}
        enterKeyHint="search"
        className={styles.input}
        placeholder="Buscar produto"
        aria-label="Buscar produto"
        onChange={handleChange}
      />
    </form>
  );
}
