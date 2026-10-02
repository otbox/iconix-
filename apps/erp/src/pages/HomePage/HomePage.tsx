import { BackendStatus } from '../../components/BackendStatus/BackendStatus.js';

export function HomePage() {
  return (
    <>
      <h1>Painel administrativo</h1>
      <p>Bem-vindo ao ERP do Iconix. Use o menu para navegar entre as telas.</p>
      <BackendStatus />
    </>
  );
}
