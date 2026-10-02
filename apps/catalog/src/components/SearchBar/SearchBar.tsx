import { Search } from 'lucide-react';
import type { FormEvent } from 'react';
import styles from './SearchBar.module.css';

export function SearchBar() {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // A busca por texto é da US-06; por enquanto o campo é só visual.
    event.preventDefault();
  }

  return (
    <form role="search" className={styles.form} onSubmit={handleSubmit}>
      {/* 20px = --icon-size-md, usado no recuo do texto no CSS. */}
      <Search className={styles.icon} size={20} />
      <input
        type="search"
        name="busca"
        className={styles.input}
        placeholder="Buscar produto"
        aria-label="Buscar produto"
      />
    </form>
  );
}
