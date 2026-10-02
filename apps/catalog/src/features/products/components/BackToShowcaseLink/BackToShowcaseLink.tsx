import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { useBackToShowcase } from '../../hooks/useBackToShowcase.js';
import styles from './BackToShowcaseLink.module.css';

type BackToShowcaseLinkProps = {
  className?: string;
};

// "← Vitrine" das telas de detalhe do Figma: volta para a vitrine com os
// mesmos filtros (e a mesma rolagem) de onde o cliente veio.
export function BackToShowcaseLink({ className }: BackToShowcaseLinkProps) {
  const backToShowcase = useBackToShowcase();

  return (
    <Link
      {...backToShowcase}
      className={className ? `${styles.link} ${className}` : styles.link}
    >
      <ArrowLeft size={20} />
      Vitrine
    </Link>
  );
}
