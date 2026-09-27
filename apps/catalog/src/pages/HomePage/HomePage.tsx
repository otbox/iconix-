import { BackendStatus } from '../../components/BackendStatus/BackendStatus.js';

export function HomePage() {
  return (
    <>
      <h1>Catálogo de produtos</h1>
      <p>Bem-vindo ao catálogo do Iconix. Use o menu para ver os produtos.</p>
      <BackendStatus />
    </>
  );
}
