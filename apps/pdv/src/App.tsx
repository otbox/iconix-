import { useCallback, useEffect, useRef, useState } from 'react';
import { usePendingSales } from './application/sale/usePendingSales.js';
import { useOnlineStatus } from './application/terminal/useOnlineStatus.js';
import { useOperator } from './application/terminal/useOperator.js';
import { useTerminalSession } from './application/terminal/useTerminalSession.js';
import { Sidebar } from './presentation/components/Sidebar/Sidebar.js';
import { Topbar } from './presentation/components/Topbar/Topbar.js';
import { OperatorDialog } from './presentation/components/OperatorDialog/OperatorDialog.js';
import { ResendResult } from './presentation/components/ResendResult/ResendResult.js';
import { PdvLayout } from './presentation/layouts/PdvLayout/PdvLayout.js';
import {
  toShortcutKey,
  type SectionId,
  type ShortcutKey,
} from './presentation/navigation.js';
import {
  SalePage,
  type SalePageHandle,
} from './presentation/pages/SalePage/SalePage.js';
import { UnderConstructionPage } from './presentation/pages/UnderConstructionPage/UnderConstructionPage.js';

function App() {
  const [section, setSection] = useState<SectionId>('sale');
  const salePageRef = useRef<SalePageHandle>(null);
  // F2/F4 em outra página voltam ao caixa; a tecla roda depois que ele aparece.
  const queuedShortcut = useRef<ShortcutKey | null>(null);
  const pendingSales = usePendingSales();
  const online = useOnlineStatus();
  const session = useTerminalSession();
  const operatorState = useOperator();
  // Sem operador lembrado, o caixa abre pedindo a identificação.
  const [operatorDialogOpen, setOperatorDialogOpen] = useState(
    () => operatorState.operator === null,
  );

  const operatorDialogOpenRef = useRef(operatorDialogOpen);
  useEffect(() => {
    operatorDialogOpenRef.current = operatorDialogOpen;
  });

  const openOperatorDialog = useCallback(() => {
    setOperatorDialogOpen(true);
  }, []);

  function closeOperatorDialog() {
    setOperatorDialogOpen(false);
  }

  // Ao fechar a lista, o foco volta para o caixa (a busca, na sacola). Só
  // depois de renderizar: antes disso, a área da venda ainda está inerte.
  const operatorDialogWasOpen = useRef(operatorDialogOpen);
  useEffect(() => {
    const closed = operatorDialogWasOpen.current && !operatorDialogOpen;
    operatorDialogWasOpen.current = operatorDialogOpen;
    if (closed && section === 'sale') salePageRef.current?.focusStage();
  }, [operatorDialogOpen, section]);

  const requestShortcut = useCallback(
    (key: ShortcutKey, event?: KeyboardEvent): boolean => {
      // Com a lista de operadores aberta, ela é quem trata as teclas.
      if (operatorDialogOpen) return false;
      if (key === 'F10') {
        // Com o pagamento aberto, o caixa segura a tecla.
        if (section === 'sale' && salePageRef.current?.handleShortcut(key)) {
          return true;
        }
        openOperatorDialog();
        return true;
      }
      if (section === 'sale') {
        return salePageRef.current?.handleShortcut(key, event) ?? false;
      }
      if (key === 'F2' || key === 'F4') {
        queuedShortcut.current = key;
        setSection('sale');
        return true;
      }
      return false;
    },
    [section, operatorDialogOpen, openOperatorDialog],
  );

  // Ao voltar para o caixa, o foco vai para a busca: o leitor de código de
  // barras digita onde estiver o foco, e o Enter dele apertaria o botão do
  // menu que ficou com o foco.
  useEffect(() => {
    // A lista de operadores aberta na abertura do caixa fica com o foco.
    if (section !== 'sale' || operatorDialogOpenRef.current) return;
    const key = queuedShortcut.current;
    queuedShortcut.current = null;
    if (key) {
      salePageRef.current?.handleShortcut(key);
    } else {
      salePageRef.current?.focusStage();
    }
  }, [section]);

  function selectSection(next: SectionId) {
    // "Caixa PDV" com o caixa já na tela não muda a seção nem roda o efeito.
    if (next === 'sale' && section === 'sale') {
      salePageRef.current?.focusStage();
    }
    setSection(next);
  }

  // Um só ouvinte de teclado para o caixa. O preventDefault segura as teclas
  // F, que a janela usaria para outras coisas (F5 fica livre).
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      const key = toShortcutKey(event);
      if (key && requestShortcut(key, event)) event.preventDefault();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [requestShortcut]);

  return (
    <PdvLayout
      sidebar={
        <Sidebar
          activeSection={section}
          onSelectSection={selectSection}
          online={online}
          session={session}
        />
      }
      topbar={
        <Topbar
          session={session}
          operator={operatorState.operator}
          onChangeOperator={openOperatorDialog}
          pendingCount={pendingSales.count}
          localApiAvailable={pendingSales.localApiAvailable}
          onShortcut={(key) => requestShortcut(key)}
          onResendPending={() => void pendingSales.resend()}
          resending={pendingSales.resending}
        />
      }
    >
      <ResendResult
        message={pendingSales.resendMessage}
        onDismiss={pendingSales.dismissResendMessage}
      />
      <SalePage
        ref={salePageRef}
        hidden={section !== 'sale'}
        blocked={operatorDialogOpen}
        session={session}
        operator={operatorState.operator}
        onOperatorRequired={openOperatorDialog}
        onSaleRegistered={() => void pendingSales.refresh()}
      />
      {section !== 'sale' && (
        <UnderConstructionPage
          section={section}
          onBackToSale={() => selectSection('sale')}
        />
      )}
      {operatorDialogOpen && (
        <OperatorDialog
          list={operatorState.list}
          current={operatorState.operator}
          onSelect={(operator) => {
            operatorState.select(operator);
            closeOperatorDialog();
          }}
          onRetry={() => void operatorState.reload()}
          onClose={closeOperatorDialog}
        />
      )}
    </PdvLayout>
  );
}

export default App;
