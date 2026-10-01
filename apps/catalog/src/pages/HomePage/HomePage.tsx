import { ProductShowcase } from '../../features/products/components/ProductShowcase/ProductShowcase.js';

export function HomePage() {
  return (
    <>
      {/* O Figma não mostra um título na vitrine, mas a página precisa de um
          h1 para leitores de tela e para a aba do navegador fazer sentido. */}
      <h1 className="visually-hidden">Catálogo de produtos</h1>
      <ProductShowcase />
    </>
  );
}
