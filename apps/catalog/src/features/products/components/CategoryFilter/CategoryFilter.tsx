import { type ReactNode, type Ref, useImperativeHandle, useRef } from 'react';
import styles from './CategoryFilter.module.css';

// Para a vitrine levar o foco até os chips (o botão de ajustes e o "Ver
// todas as categorias" da busca sem resultado).
export type CategoryFilterHandle = {
  // null é o chip "Todos". O próprio foco faz o navegador rolar até o chip.
  focusChip: (category: string | null) => void;
};

type CategoryFilterProps = {
  categories: string[];
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
  ref?: Ref<CategoryFilterHandle>;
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
  ref,
}: CategoryFilterProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  const options = [
    { label: 'Todos', category: null },
    ...categories.map((category) => ({ label: category, category })),
  ];

  useImperativeHandle(ref, () => ({
    focusChip(category) {
      const index = options.findIndex((option) => option.category === category);
      groupRef.current?.querySelectorAll('button')[index]?.focus();
    },
  }));

  return (
    <CategoryBar>
      <div
        ref={groupRef}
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
