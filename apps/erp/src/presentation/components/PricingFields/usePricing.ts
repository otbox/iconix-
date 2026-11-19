import { useMemo, useState } from 'react';
import {
  isPricingEdited,
  resolvePricing,
  toPricingState,
  type PricingSource,
  type PricingState,
  type ResolvedPricing,
} from './pricingForm.js';

export interface PricingApi {
  state: PricingState;
  resolved: ResolvedPricing;
  /** Algo mudou em relação ao que o bloco abriu mostrando (a origem). */
  edited: boolean;
  setCost: (text: string) => void;
  /** Digitar o preço faz dele o campo que manda: o markup sai dele. */
  setPrice: (text: string) => void;
  /** Digitar o markup faz dele o campo que manda: o preço sai dele. */
  setMarkup: (text: string) => void;
  setPixEnabled: (enabled: boolean) => void;
  setPixDiscount: (text: string) => void;
}

interface UsePricingOptions {
  /** O que o cadastro ou o produto já tem; undefined num cadastro novo. */
  source?: PricingSource;
  /**
   * Muda quando o bloco precisa recomeçar de outra origem (o produto escolhido
   * no painel de entrada). O valor anterior se perde.
   */
  sourceKey: string;
  /** Depois de cada edição, com o estado novo. */
  onChange?: (next: PricingState) => void;
}

/** O estado do bloco de precificação e as ações dos seus campos. */
export function usePricing({
  source,
  sourceKey,
  onChange,
}: UsePricingOptions): PricingApi {
  const [state, setState] = useState(() => toPricingState(source));
  const [currentKey, setCurrentKey] = useState(sourceKey);
  // Outra origem: o estado recomeça dela, já nesta renderização, sem passar
  // um quadro com os valores da anterior.
  const restarted = currentKey !== sourceKey;
  const effective = restarted ? toPricingState(source) : state;
  if (restarted) {
    setCurrentKey(sourceKey);
    setState(effective);
  }
  const resolved = useMemo(() => resolvePricing(effective), [effective]);
  const edited = isPricingEdited(effective, source);

  function update(next: PricingState) {
    setState(next);
    onChange?.(next);
  }

  return {
    state: effective,
    resolved,
    edited,
    setCost: (costText) => update({ ...effective, costText }),
    setPrice: (priceText) =>
      update({ ...effective, driver: 'price', priceText }),
    setMarkup: (markupText) =>
      update({ ...effective, driver: 'markup', markupText }),
    setPixEnabled: (pixEnabled) => update({ ...effective, pixEnabled }),
    setPixDiscount: (pixDiscountText) =>
      update({ ...effective, pixDiscountText }),
  };
}
