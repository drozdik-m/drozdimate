import { ArrowLeft } from 'lucide-react';
import { Link, type LinkProps } from '@/components/ui/Link';
import styles from './BackLink.module.scss';

export type BackLinkProps = Pick<LinkProps, 'href' | 'render' | 'children'>;

/** The way back to a parent page, shown above the page's heading. The text names the page it leads to */
export function BackLink({ href, render, children }: BackLinkProps) {
  return (
    <Link href={href} render={render} className={styles.Root}>
      <ArrowLeft className={styles.Icon} aria-hidden="true" />
      {children}
    </Link>
  );
}
