import { Search } from 'lucide-react';
import type { ChangeEvent, FormEvent } from 'react';
import styles from './SearchBar.module.css';

const SEARCH_FIELD_NAME = 'busca';

type SearchBarProps = {
  /** Termo buscado atualmente (vem da URL). */
  searchTerm: string;
  onSearch: (searchTerm: string) => void;
};

export function SearchBar({ searchTerm, onSearch }: SearchBarProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    onSearch(String(formData.get(SEARCH_FIELD_NAME) ?? ''));
  }

  // O "x" nativo do campo de busca (e apagar tudo) já mostra todos de novo,
  // sem o cliente precisar confirmar a busca vazia.
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.value === '' && searchTerm) {
      onSearch('');
    }
  }

  return (
    <form role="search" className={styles.form} onSubmit={handleSubmit}>
      {/* 20px = --icon-size-md, usado no recuo do texto no CSS. */}
      <Search className={styles.icon} size={20} />
      <input
        // A key recria o campo quando a busca muda por fora (ex.: "Limpar
        // busca" na vitrine), para o texto digitado acompanhar a URL.
        key={searchTerm}
        type="search"
        name={SEARCH_FIELD_NAME}
        defaultValue={searchTerm}
        enterKeyHint="search"
        className={styles.input}
        placeholder="Buscar produto"
        aria-label="Buscar produto"
        onChange={handleChange}
      />
    </form>
  );
}
