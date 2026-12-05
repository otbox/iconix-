import { useEffect, useState } from 'react';
import { fetchStoreInfo, type StoreInfo } from '../api/storeApi.js';

// Leitura única dos dados da loja, compartilhada: a faixa, a garantia, a
// retirada e a folha de atendimento usam a mesma resposta, e quem monta
// enquanto ela não chegou espera o mesmo pedido. Fica em memória enquanto o
// catálogo está aberto; recarregar a página busca de novo (e atualiza o
// "Loja Aberta").
let cachedStoreInfo: StoreInfo | null = null;
let pendingRequest: Promise<StoreInfo> | null = null;

export function clearStoreInfoCache() {
  cachedStoreInfo = null;
  pendingRequest = null;
}

function loadStoreInfo(): Promise<StoreInfo> {
  pendingRequest ??= fetchStoreInfo()
    .then((storeInfo) => {
      cachedStoreInfo = storeInfo;
      return storeInfo;
    })
    // Depois de uma falha, o próximo componente que montar tenta de novo.
    .finally(() => {
      pendingRequest = null;
    });
  return pendingRequest;
}

/**
 * Dados da loja, ou null enquanto carregam ou se a leitura falhar. Com null
 * os blocos da loja não aparecem (nada de texto de exemplo), e o resto do
 * catálogo segue normal.
 */
export function useStoreInfo(): StoreInfo | null {
  const [storeInfo, setStoreInfo] = useState(cachedStoreInfo);

  useEffect(() => {
    if (cachedStoreInfo) return;
    let mounted = true;

    loadStoreInfo()
      .then((loaded) => {
        if (mounted) setStoreInfo(loaded);
      })
      // Sem os dados, os blocos da loja só não aparecem; não há o que
      // mostrar ao cliente.
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  return storeInfo;
}
