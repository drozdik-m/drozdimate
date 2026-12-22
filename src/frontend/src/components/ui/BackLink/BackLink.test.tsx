import { render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import { BackLink } from './BackLink';

/** Stands in for a router link component that renders an <a> */
function RouterLink({ children, ...props }: ComponentProps<'a'>) {
  return (
    <a {...props} data-router="yes">
      {children}
    </a>
  );
}

describe('BackLink', () => {
  it('is a link named by its text, without the arrow', () => {
    render(<BackLink href="/">All projects</BackLink>);

    const link = screen.getByRole('link', { name: 'All projects' });
    expect(link).toHaveAttribute('href', '/');
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders the router link it is given', () => {
    render(
      <BackLink href="/" render={<RouterLink />}>
        All projects
      </BackLink>,
    );

    expect(screen.getByRole('link', { name: 'All projects' })).toHaveAttribute('data-router', 'yes');
  });
});
