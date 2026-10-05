import type { ProductBadge } from '../../../domain/product/productBadge.js';
import { Badge } from '../../components/Badge/Badge.js';
import { describeBadge } from './productListItem.js';

function IconStar() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function IconPercent() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="19" y1="5" x2="5" y2="19" />
      <circle cx="6.5" cy="6.5" r="2.5" />
      <circle cx="17.5" cy="17.5" r="2.5" />
    </svg>
  );
}

function IconWarning() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

// O selo da coluna Status, com os ícones do Figma: ☆ Mais Vendido,
// % Promoção e ⚠ Reposição. O texto é o mesmo da planilha exportada.
export function ProductStatusBadge({ badge }: { badge: ProductBadge }) {
  const text = describeBadge(badge);
  switch (badge.kind) {
    case 'inactive':
      return <Badge variant="muted">{text}</Badge>;
    case 'restock':
      return (
        <Badge variant="restock" icon={<IconWarning />}>
          {text}
        </Badge>
      );
    case 'promotion':
      return (
        <Badge variant="promotion" icon={<IconPercent />}>
          {text}
        </Badge>
      );
    case 'bestSeller':
      return (
        <Badge variant="bestSeller" icon={<IconStar />}>
          {text}
        </Badge>
      );
    case 'active':
      return <Badge variant="active">{text}</Badge>;
  }
}
