import type { ReactNode } from 'react';
import styles from './CategoryFilter.module.css';

type CategoryFilterProps = {
  categories: string[];
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
};

// Faixa dos chips. No celular ela fica grudada logo abaixo da busca, como
// parte do topo fixo do Figma; o data-attribute avisa o index.css para
// reservar a altura dela no scroll-padding.
function CategoryBar({ children }: { children: ReactNode }) {
  return (
    <div className={`full-bleed ${styles.bar}`} data-sticky-category-bar="">
      {children}
    </div>
  );
}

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
    <CategoryBar>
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
    </CategoryBar>
  );
}

// Chips de mentira enquanto os produtos carregam, na mesma faixa, para a
// vitrine não pular quando eles chegam.
const SKELETON_CHIP_COUNT = 3;

export function CategoryFilterSkeleton() {
  return (
    <CategoryBar>
      <div className={styles.chips} aria-hidden="true">
        {Array.from({ length: SKELETON_CHIP_COUNT }, (_, index) => (
          <span key={index} className={styles.skeletonChip} />
        ))}
      </div>
    </CategoryBar>
  );
}
