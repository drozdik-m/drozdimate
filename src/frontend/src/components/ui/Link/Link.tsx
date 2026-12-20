import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { ArrowUpRight } from 'lucide-react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './Link.module.scss';

export interface LinkProps extends Omit<ComponentPropsWithRef<'a'>, 'className'> {
  /** inline sits in running text; standalone is a bold link on its own line */
  variant?: 'inline' | 'standalone';
  /** Opens in a new tab, shows an arrow and tells screen readers about the new tab */
  external?: boolean;
  /** Replaces the default <a>, for example with a router link */
  render?: useRender.RenderProp;
  className?: string;
  href: string;
  children: ReactNode;
}

export function Link({ variant = 'inline', external = false, render, className, children, ...props }: LinkProps) {
  const content = (
    <>
      {children}
      {external && (
        <>
          <span className={styles.srOnly}> (opens in a new tab)</span>
          <ArrowUpRight className={styles.icon} aria-hidden="true" />
        </>
      )}
    </>
  );

  return useRender({
    defaultTagName: 'a',
    render,
    props: mergeProps<'a'>(
      {
        className: cx(styles.Link, styles[variant], className),
        ...(external && { target: '_blank', rel: 'noopener noreferrer' }),
        children: content,
      },
      props,
    ),
  });
}
