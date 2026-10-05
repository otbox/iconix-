import { Link } from 'react-router';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { Badge } from '../../components/Badge/Badge.js';
import { getButtonClassName } from '../../components/Button/buttonClassName.js';
import type { UnderConstructionContent } from './underConstructionContent.js';
import styles from './UnderConstructionPage.module.css';

function IconConstruction() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="6" width="20" height="8" rx="1" />
      <path d="M17 14v7" />
      <path d="M7 14v7" />
      <path d="M17 3v3" />
      <path d="M7 3v3" />
      <path d="M10 14 2.3 6.3" />
      <path d="m14 6 7.7 7.7" />
      <path d="m8 6 8 8" />
    </svg>
  );
}

// Itens do menu que ainda não têm tela no ERP. Em vez da página em branco,
// a pessoa vê o que vai ter ali e do que isso depende.
export function UnderConstructionPage({
  title,
  summary,
  planned,
  dependsOn,
}: UnderConstructionContent) {
  return (
    <section className={styles.page} aria-labelledby="under-construction-title">
      <span className={styles.icon} aria-hidden="true">
        <IconConstruction />
      </span>
      <Badge variant="attention">Em construção</Badge>
      <h1 id="under-construction-title" className={styles.title}>
        {title}
      </h1>
      <p className={styles.summary}>{summary}</p>

      <div className={styles.lists}>
        <div className={styles.listBlock}>
          <h2 className={styles.listTitle}>O que vai ter aqui</h2>
          <ul className={styles.list}>
            {planned.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className={styles.listBlock}>
          <h2 className={styles.listTitle}>Depende de</h2>
          <ul className={styles.list}>
            {dependsOn.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <Link to={ROUTE_PATHS.products} className={getButtonClassName('primary')}>
        Ir para Produtos &amp; Preços
      </Link>
    </section>
  );
}
