import styles from './SubcategoryFilter.module.css';

type SubcategoryFilterProps = {
  category: string;
  subcategories: string[];
  selectedSubcategory: string | null;
  onSelectSubcategory: (subcategory: string | null) => void;
};

// Segunda linha de chips, só quando a categoria escolhida tem subcategorias
// (ex.: Cabos → Motorola, Samsung, Type-C). "Todas" mostra a categoria
// inteira, inclusive os produtos sem subcategoria. Fica fora da faixa grudada
// no topo: rola junto com a lista.
export function SubcategoryFilter({
  category,
  subcategories,
  selectedSubcategory,
  onSelectSubcategory,
}: SubcategoryFilterProps) {
  const options = [
    { label: 'Todas', subcategory: null },
    ...subcategories.map((subcategory) => ({
      label: subcategory,
      subcategory,
    })),
  ];

  return (
    <div
      role="group"
      aria-label={`Subcategorias de ${category}`}
      className={styles.chips}
    >
      {options.map(({ label, subcategory }) => {
        const isSelected = subcategory === selectedSubcategory;

        return (
          <button
            key={label}
            type="button"
            // aria-pressed faz o leitor de tela anunciar qual chip está ativo.
            aria-pressed={isSelected}
            className={
              isSelected ? `${styles.chip} ${styles.selected}` : styles.chip
            }
            onClick={() => onSelectSubcategory(subcategory)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
