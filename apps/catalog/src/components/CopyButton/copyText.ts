// Copia o texto para a área de transferência. Devolve false quando não deu:
// a API só existe em HTTPS (ou localhost) e o navegador pode negar. Quem usa
// decide o que mostrar no lugar (ex.: o link para copiar à mão).
export async function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard?.writeText) return false;

  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    console.error('Falha ao copiar para a área de transferência', { error });
    return false;
  }
}
