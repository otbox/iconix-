import styles from './CategoryFilter.module.css';

type CategoryFilterProps = {
  categories: string[];
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
};

export function CategoryFilter({
  categories,
  selectedCategory,
  onSelectCategory,
}: CategoryFilterProps) {
  const options = [
    { label: 'Todos', category: null },
    ...categories.map((category) => ({ label: category, category })),
  ];

  return (
    <div
      role="group"
      aria-label="Filtrar por categoria"
      className={styles.chips}
    >
      {options.map(({ label, category }) => {
        const isSelected = category === selectedCategory;

        return (
          <button
            key={label}
            type="button"
            // aria-pressed faz o leitor de tela anunciar qual chip está ativo.
            aria-pressed={isSelected}
            className={
              isSelected ? `${styles.chip} ${styles.selected}` : styles.chip
            }
            onClick={() => onSelectCategory(category)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
