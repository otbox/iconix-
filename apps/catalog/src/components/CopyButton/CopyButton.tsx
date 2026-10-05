import { Check } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { copyText } from './copyText.js';

// Tempo que o aviso fica no lugar do rótulo do botão.
const FEEDBACK_DURATION_MS = 3000;

// Um objeto novo a cada toque (e não só o texto): copiar de novo com o aviso
// ainda na tela muda o estado e reinicia o prazo, mesmo que o aviso seja igual.
type CopyResult = { status: 'copied' | 'failed' } | null;

type CopyButtonProps = {
  /** O que vai para a área de transferência (ex.: "#RL-065"). */
  text: string;
  /** Aviso depois de copiar (ex.: "Referência copiada"). */
  copiedMessage: string;
  /** Visual de cada uso: o botão não tem estilo próprio. */
  className?: string;
  /** Ícone e rótulo do botão antes de copiar. */
  children: ReactNode;
};

// Botão que copia um texto curto (como a referência do produto). O aviso
// aparece no lugar do rótulo por alguns segundos, sem empurrar o que vem
// embaixo, e é anunciado pelo leitor de tela. Se não der para copiar (fora
// do HTTPS, navegador sem permissão), o aviso mostra o texto para o cliente
// anotar.
export function CopyButton({
  text,
  copiedMessage,
  className,
  children,
}: CopyButtonProps) {
  const [result, setResult] = useState<CopyResult>(null);

  useEffect(() => {
    if (!result) return;

    const timeoutId = setTimeout(() => setResult(null), FEEDBACK_DURATION_MS);
    return () => clearTimeout(timeoutId);
  }, [result]);

  async function handleClick() {
    // Esvazia a região de status antes de copiar: assim o leitor de tela
    // anuncia de novo o mesmo aviso num segundo toque (como no ShareButton).
    setResult(null);
    setResult({ status: (await copyText(text)) ? 'copied' : 'failed' });
  }

  const feedback = result
    ? {
        copied: copiedMessage,
        failed: `Não foi possível copiar ${text}`,
      }[result.status]
    : '';

  return (
    <>
      <button type="button" className={className} onClick={handleClick}>
        {!result ? (
          children
        ) : (
          <>
            {result.status === 'copied' && <Check size={16} />}
            {feedback}
          </>
        )}
      </button>
      {/* Região sempre montada: o leitor de tela anuncia quando o texto
          muda. */}
      <span role="status" className="visually-hidden">
        {feedback}
      </span>
    </>
  );
}
