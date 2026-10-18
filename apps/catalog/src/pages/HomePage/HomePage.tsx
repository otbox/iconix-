import { ProductShowcase } from '../../features/products/components/ProductShowcase/ProductShowcase.js';

export function HomePage() {
  return (
    <>
      {/* O Figma não mostra um título na vitrine, mas leitores de tela usam o
          h1 para entender e navegar pela página. */}
      <h1 className="visually-hidden">Catálogo de produtos</h1>
      <ProductShowcase />
    </>
  );
}
