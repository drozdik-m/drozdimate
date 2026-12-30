import { cx } from '@/lib/cx';
import type { TreeBlock, TreeItem } from '../export/blocks';
import styles from './ReportTree.module.scss';

export type ReportTreeProps = Pick<TreeBlock, 'items'>;

interface Branch {
  item: TreeItem;
  children: Branch[];
}

/** Work items below each other as in the section Work items, with the sum of each branch */
export function ReportTree({ items }: ReportTreeProps) {
  return <Level branches={toBranches(items)} />;
}

function Level({ branches }: { branches: readonly Branch[] }) {
  return (
    <ul className={styles.Level}>
      {branches.map(({ item, children }) => (
        <li key={item.key}>
          <Row {...item} />
          {children.length > 0 && <Level branches={children} />}
        </li>
      ))}
    </ul>
  );
}

function Row({ name, isBranch, effort, missing, range, description }: TreeItem) {
  // Without an effort, the end of the line says why
  const details = [effort && missing, range].filter(Boolean).join(' · ');
  return (
    <div className={cx(styles.Row, isBranch && styles.Branch)}>
      <p className={styles.Line}>
        <span className={styles.Name}>{name}</span> {effort ? <span className={styles.Effort}>{effort}</span> : <span className={styles.Missing}>{missing}</span>}
      </p>
      {details && <p className={styles.Details}>{details}</p>}
      {description && <p className={styles.Description}>{description}</p>}
    </div>
  );
}

/** The items stand in the order of the screen, each branch before what is in it */
function toBranches(items: readonly TreeItem[]): Branch[] {
  const roots: Branch[] = [];
  const path: Branch[] = [];
  for (const item of items) {
    const branch: Branch = { item, children: [] };
    path.length = Math.min(path.length, item.level - 1);
    (path.length > 0 ? path[path.length - 1].children : roots).push(branch);
    path.push(branch);
  }
  return roots;
}
