import { render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import styles from './Button.module.scss';
import { ButtonLink } from './ButtonLink';

/** Stands in for a router link component that renders an <a> */
function RouterLink({ children, ...props }: ComponentProps<'a'>) {
  return (
    <a {...props} data-router="yes">
      {children}
    </a>
  );
}

describe('ButtonLink', () => {
  it('is a link with its name and href', () => {
    render(<ButtonLink href="/pricing">See pricing</ButtonLink>);
    expect(screen.getByRole('link', { name: 'See pricing' })).toHaveAttribute('href', '/pricing');
  });

  it('uses the shared button classes', () => {
    render(
      <ButtonLink href="/pricing" variant="secondary" size="lg">
        See pricing
      </ButtonLink>,
    );
    expect(screen.getByRole('link')).toHaveClass(styles.Button, styles.secondary, styles.lg);
  });

  it('defaults to primary and md', () => {
    render(<ButtonLink href="/pricing">See pricing</ButtonLink>);
    expect(screen.getByRole('link')).toHaveClass(styles.primary, styles.md);
  });

  it('opens an external link in a new tab and says so', () => {
    render(
      <ButtonLink href="https://example.com" external>
        Docs
      </ButtonLink>,
    );
    const link = screen.getByRole('link', { name: 'Docs (opens in a new tab)' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const arrow = link.querySelector('svg.lucide-arrow-up-right');
    expect(arrow?.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('hands its classes and children to a render element', () => {
    render(
      <ButtonLink href="/pricing" render={<RouterLink />}>
        See pricing
      </ButtonLink>,
    );
    const link = screen.getByRole('link', { name: 'See pricing' });
    expect(link).toHaveAttribute('data-router', 'yes');
    expect(link).toHaveClass(styles.Button);
  });
});
