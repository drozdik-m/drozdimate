import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { ArrowUpRight } from 'lucide-react';
import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react';
import type { ButtonVariant, Size } from '@/components/ui/types';
import { ButtonIcon } from './Button';
import styles from './Button.module.scss';
import { buttonClassName } from './buttonClassName';

export interface ButtonLinkProps extends Omit<ComponentPropsWithRef<'a'>, 'className'> {
  variant?: Exclude<ButtonVariant, 'danger'>;
  size?: Size;
  fullWidth?: boolean;
  iconStart?: ReactElement;
  iconEnd?: ReactElement;
  /** Opens in a new tab, shows an arrow and tells screen readers about the new tab */
  external?: boolean;
  /** Replaces the default <a>, for example with a router link; it must render an <a> */
  render?: ReactElement;
  className?: string;
  href: string;
  children: ReactNode;
}

/**
 * A link that looks like a button, for navigation.
 * Base UI advises against rendering links through Button, so this styles an <a> directly (research R-02).
 * It has no disabled state: if the user cannot follow a link, leave it out of the page.
 */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  iconStart,
  iconEnd,
  external = false,
  render,
  className,
  children,
  ...props
}: ButtonLinkProps) {
  const content = (
    <>
      {iconStart && <ButtonIcon>{iconStart}</ButtonIcon>}
      <span className={styles.Label}>
        {children}
        {external && <span className={styles.srOnly}> (opens in a new tab)</span>}
      </span>
      {iconEnd && <ButtonIcon>{iconEnd}</ButtonIcon>}
      {external && (
        <ButtonIcon className={styles.external}>
          <ArrowUpRight />
        </ButtonIcon>
      )}
    </>
  );

  return useRender({
    defaultTagName: 'a',
    render,
    props: mergeProps<'a'>(
      {
        className: buttonClassName({ variant, size, fullWidth, className }),
        ...(external && { target: '_blank', rel: 'noopener noreferrer' }),
        children: content,
      },
      props,
    ),
  });
}
