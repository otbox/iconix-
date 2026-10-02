import { ArrowLeft } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { getShowcaseReturnPath } from '../../showcaseReturn.js';
import styles from './BackToShowcaseLink.module.css';

type BackToShowcaseLinkProps = {
  className?: string;
};

// "← Vitrine" das telas de detalhe do Figma: volta para a vitrine com os
// mesmos filtros de onde o cliente veio.
export function BackToShowcaseLink({ className }: BackToShowcaseLinkProps) {
  const { state } = useLocation();

  return (
    <Link
      to={getShowcaseReturnPath(state)}
      className={className ? `${styles.link} ${className}` : styles.link}
    >
      <ArrowLeft size={20} />
      Vitrine
    </Link>
  );
}
