import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import { Link } from './Link';
import styles from './Link.module.scss';

/** Stands in for a router link component that renders an <a> */
function RouterLink({ children, ...props }: ComponentProps<'a'>) {
  return (
    <a {...props} data-router="yes">
      {children}
    </a>
  );
}

describe('Link', () => {
  it('is a link with its name', () => {
    render(<Link href="/about">About us</Link>);
    expect(screen.getByRole('link', { name: 'About us' })).toHaveAttribute('href', '/about');
  });

  it('is inline by default and standalone on request', () => {
    render(
      <>
        <Link href="/a">Inline</Link>
        <Link href="/b" variant="standalone">
          Standalone
        </Link>
      </>,
    );
    expect(screen.getByRole('link', { name: 'Inline' })).toHaveClass(styles.Link, styles.inline);
    expect(screen.getByRole('link', { name: 'Standalone' })).toHaveClass(styles.Link, styles.standalone);
  });

  it('opens an external link in a new tab and says so', () => {
    render(
      <Link href="https://example.com" external>
        Example
      </Link>,
    );
    const link = screen.getByRole('link', { name: 'Example (opens in a new tab)' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link.querySelector('svg.lucide-arrow-up-right')).toHaveAttribute('aria-hidden', 'true');
  });

  it('hands its styling to a render element', () => {
    render(
      <Link href="/about" render={<RouterLink />}>
        About us
      </Link>,
    );
    const link = screen.getByRole('link', { name: 'About us' });
    expect(link).toHaveAttribute('data-router', 'yes');
    expect(link).toHaveClass(styles.Link);
  });

  it('is reached with Tab', async () => {
    const user = userEvent.setup();
    render(<Link href="/about">About us</Link>);
    await user.tab();
    expect(screen.getByRole('link')).toHaveFocus();
  });
});
