import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ComponentPropsWithRef } from 'react';
import { SectionLayout } from './SectionLayout';

// Stands in for a router link, which sets aria-current on the active address itself
function ActiveRouterLink({ children, ...props }: ComponentPropsWithRef<'a'>) {
  return (
    <a {...props} aria-current="page">
      {children}
    </a>
  );
}

function Example() {
  return (
    <SectionLayout.Root>
      <SectionLayout.Nav aria-label="Project sections">
        <SectionLayout.NavItem href="/p/1/description" current>
          Description
        </SectionLayout.NavItem>
        <SectionLayout.NavItem href="/p/1/settings">Settings</SectionLayout.NavItem>
      </SectionLayout.Nav>
      <SectionLayout.Content>
        <h2>Description</h2>
      </SectionLayout.Content>
    </SectionLayout.Root>
  );
}

describe('SectionLayout', () => {
  it('is a labelled navigation with a list of links', () => {
    render(<Example />);

    const nav = screen.getByRole('navigation', { name: 'Project sections' });
    expect(nav).toContainElement(screen.getByRole('list'));
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  it('marks only the current item with aria-current="page"', () => {
    render(<Example />);

    expect(screen.getByRole('link', { name: 'Description' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
  });

  it('keeps an aria-current that a router link sets itself', () => {
    render(
      <SectionLayout.Nav aria-label="Sections">
        <SectionLayout.NavItem href="/a" render={<ActiveRouterLink />}>
          Active by router
        </SectionLayout.NavItem>
      </SectionLayout.Nav>,
    );

    expect(screen.getByRole('link', { name: 'Active by router' })).toHaveAttribute('aria-current', 'page');
  });
});
