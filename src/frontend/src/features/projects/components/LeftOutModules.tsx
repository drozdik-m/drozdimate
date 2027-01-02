import { useId } from 'react';
import { formatNumber } from '@/lib/numbers';
import { wordFor } from '../summary/words';
import type { ModuleItem } from '../variants/moduleItem';
import styles from './LeftOutModules.module.scss';
import { ModuleDot } from './ModuleDot';
import { NameLabel } from './NameLabel';
import { SectionLink } from './SectionLink';

export interface LeftOutModulesProps {
  projectId: string;
  /** The chosen variant */
  variantName: string;
  /** The modules it does not contain, in their order; there is at least one */
  modules: readonly Pick<ModuleItem, 'id' | 'text' | 'color' | 'description'>[];
}

/** The exclusions that follow from the chosen variant, below those the members wrote. For reading only, so its rows have no surface and no controls */
export function LeftOutModules({ projectId, variantName, modules }: LeftOutModulesProps) {
  const headingId = useId();

  return (
    <section className={styles.Root} aria-labelledby={headingId}>
      <div className={styles.Bar}>
        <h3 id={headingId} className={styles.Heading}>
          Not in <NameLabel>{variantName}</NameLabel>
        </h3>
        <span className={styles.Count}>
          {formatNumber(modules.length)} {wordFor(modules.length, 'module', 'modules')}
        </span>
      </div>
      <p className={styles.Explanation}>
        Implicit exclusions from left out modules in the selected variant. Change them in <SectionLink projectId={projectId} to="variants" />.
      </p>
      <ul className={styles.Rows}>
        {modules.map(({ id, text, color, description }) => (
          <li key={id} className={styles.Row}>
            <ModuleDot color={color} size="lg" />
            <div className={styles.Text}>
              <p className={styles.Name}>{text}</p>
              {description !== '' && <p className={styles.Description}>{description}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
