import {
  BatteryFull,
  Bluetooth,
  Check,
  Droplet,
  type LucideIcon,
} from 'lucide-react';
import { normalizeForSearch } from '../../searchProducts.js';
import styles from './ProductHighlights.module.css';

// Ícones do Figma para os destaques mais comuns, pela palavra no texto (sem
// acento e sem maiúscula). Os demais destaques ganham um ✓.
const HIGHLIGHT_ICONS: ReadonlyArray<[keyword: string, icon: LucideIcon]> = [
  ['bluetooth', Bluetooth],
  ['bateria', BatteryFull],
  ['agua', Droplet],
];

function getHighlightIcon(highlight: string): LucideIcon {
  const text = normalizeForSearch(highlight);
  return (
    HIGHLIGHT_ICONS.find(([keyword]) => text.includes(keyword))?.[1] ?? Check
  );
}

type ProductHighlightsProps = {
  highlights: string[];
};

// Caixa cinza com os destaques do produto, um por linha.
export function ProductHighlights({ highlights }: ProductHighlightsProps) {
  return (
    <ul className={styles.highlights} aria-label="Destaques do produto">
      {highlights.map((highlight) => {
        const Icon = getHighlightIcon(highlight);
        return (
          <li key={highlight} className={styles.highlight}>
            <Icon size={14} className={styles.icon} />
            {highlight}
          </li>
        );
      })}
    </ul>
  );
}
