import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import type { ComponentPropsWithRef } from 'react';
import { Link, type LinkProps } from '@/components/ui/Link';
import { cx } from '@/lib/cx';
import { plainNumber } from '@/lib/numbers';
import styles from './Card.module.scss';

export interface CardRootProps extends Omit<ComponentPropsWithRef<'div'>, 'className'> {
  /** The whole card follows its one Card.Link; use exactly one */
  interactive?: boolean;
  /** Replaces the default <div>, for example with <article> or <li> */
  render?: useRender.RenderProp;
  className?: string;
}

export function CardRoot({ interactive = false, render, className, ...props }: CardRootProps) {
  return useRender({
    defaultTagName: 'div',
    render,
    props: mergeProps<'div'>({ className: cx(styles.Root, interactive && styles.interactive, className) }, props),
  });
}

type DivProps = ComponentPropsWithRef<'div'>;

export function CardHeader({ className, ...props }: DivProps) {
  return <div {...props} className={cx(styles.Header, className)} />;
}

export interface CardTitleProps extends ComponentPropsWithRef<'h3'> {
  /** Heading level; pick the one that fits the page outline */
  level?: 2 | 3 | 4;
}

export function CardTitle({ level = 3, className, ...props }: CardTitleProps) {
  const Heading: `h${typeof level}` = `h${plainNumber(level)}`;
  return <Heading {...props} className={cx(styles.Title, className)} />;
}

export function CardBody({ className, ...props }: DivProps) {
  return <div {...props} className={cx(styles.Body, className)} />;
}

export function CardFooter({ className, ...props }: DivProps) {
  return <div {...props} className={cx(styles.Footer, className)} />;
}

export type CardLinkProps = Omit<LinkProps, 'variant'>;

/** The card's one link; inside an interactive root it covers the whole card */
export function CardLink({ className, ...props }: CardLinkProps) {
  return <Link {...props} className={cx(styles.Link, className)} />;
}
