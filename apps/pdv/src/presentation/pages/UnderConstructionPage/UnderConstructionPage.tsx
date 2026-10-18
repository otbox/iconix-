import { IconConstruction } from '../../components/icons.js';
import { SECTION_LABELS, UNDER_CONSTRUCTION_NOTES } from '../../navigation.js';
import type { SectionId } from '../../navigation.js';
import styles from './UnderConstructionPage.module.css';

type UnderConstructionPageProps = {
  section: Exclude<SectionId, 'sale'>;
  onBackToSale: () => void;
};

export function UnderConstructionPage({
  section,
  onBackToSale,
}: UnderConstructionPageProps) {
  return (
    <section className={styles.card} aria-labelledby="under-construction">
      <span className={styles.icon}>
        <IconConstruction size={28} />
      </span>
      <h1 id="under-construction" className={styles.title}>
        {SECTION_LABELS[section]}
      </h1>
      <p className={styles.badge}>Em construção</p>
      <p className={styles.note}>{UNDER_CONSTRUCTION_NOTES[section]}</p>
      <button type="button" className={styles.back} onClick={onBackToSale}>
        Voltar para o Caixa PDV
      </button>
    </section>
  );
}
