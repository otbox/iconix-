// O localStorage pode não existir ou recusar a escrita (cota cheia, modo
// privado). Nesses casos o caixa continua funcionando, só sem guardar.

export function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function removeStored(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Sem o localStorage, não há o que apagar.
  }
}

/** Devolve false quando o navegador não deixou guardar. */
export function writeStoredJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
