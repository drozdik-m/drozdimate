import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useState, type ComponentPropsWithRef } from 'react';
import { SectionLayout, type SectionLayoutNavGroupProps } from './SectionLayout';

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
        <SectionLayout.NavItem href="/p/1/areas" current>
          Areas
        </SectionLayout.NavItem>
        <SectionLayout.NavItem href="/p/1/settings">Settings</SectionLayout.NavItem>
      </SectionLayout.Nav>
      <SectionLayout.Content>
        <h2>Areas</h2>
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

    expect(screen.getByRole('link', { name: 'Areas' })).toHaveAttribute('aria-current', 'page');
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

type GroupProps = Partial<Omit<SectionLayoutNavGroupProps, 'onExpandedChange' | 'toggleLabel' | 'label'>>;

// Owns the state, as the menu of a page does
function Group({ expanded: initial = false, children, ...props }: GroupProps) {
  const [expanded, setExpanded] = useState(initial);
  return (
    <SectionLayout.Nav aria-label="Project sections">
      <SectionLayout.NavGroup
        label="Documents"
        href="/p/1/documents"
        expanded={expanded}
        onExpandedChange={setExpanded}
        toggleLabel={expanded ? 'Hide documents' : 'Show documents'}
        {...props}
      >
        {children}
      </SectionLayout.NavGroup>
    </SectionLayout.Nav>
  );
}

const entries = [
  <SectionLayout.NavSubItem key="1" href="/p/1/documents/1">
    Client brief
  </SectionLayout.NavSubItem>,
  <SectionLayout.NavSubItem key="2" href="/p/1/documents/2" current mark={{ icon: <svg />, text: 'outdated' }}>
    Requirements v1
  </SectionLayout.NavSubItem>,
];

describe('SectionLayout.NavGroup', () => {
  it('unfolds and folds its entries with a button beside the link', async () => {
    const user = userEvent.setup();
    render(<Group>{entries}</Group>);
    const button = screen.getByRole('button', { name: 'Show documents' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Client brief' })).not.toBeInTheDocument();

    await user.click(button);

    expect(screen.getByRole('button', { name: 'Hide documents' })).toHaveAttribute('aria-expanded', 'true');
    const group = screen.getByRole('link', { name: 'Documents' }).closest('li');
    expect(within(group as HTMLElement).getByRole('list')).toContainElement(screen.getByRole('link', { name: 'Client brief' }));

    await user.click(screen.getByRole('button', { name: 'Hide documents' }));
    expect(screen.queryByRole('link', { name: 'Client brief' })).not.toBeInTheDocument();
  });

  it('leaves folding to the button: the link only opens its page', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
    render(<Group onClick={onClick}>{entries}</Group>);

    await user.click(screen.getByRole('link', { name: 'Documents' }));

    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
  });

  it.each([
    ['no entries', undefined],
    ['an empty list of entries', []],
  ])('has no button with %s', (_, children) => {
    render(<Group expanded>{children}</Group>);

    expect(screen.getByRole('link', { name: 'Documents' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getAllByRole('list')).toHaveLength(1);
  });

  it('is the current page itself when it is current', () => {
    render(<Group current>{entries}</Group>);

    expect(screen.getByRole('link', { name: 'Documents' })).toHaveAttribute('aria-current', 'page');
  });

  it('says that the current page is inside it', () => {
    render(<Group containsCurrent>{entries}</Group>);

    expect(screen.getByRole('link', { name: 'Documents' })).toHaveAttribute('aria-current', 'true');
  });

  it('marks the current entry and names the mark of an entry', () => {
    render(
      <Group expanded containsCurrent>
        {entries}
      </Group>,
    );

    expect(screen.getByRole('link', { name: 'Requirements v1 outdated' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Client brief' })).not.toHaveAttribute('aria-current');
  });

  it('keeps an aria-current that a router link sets on an entry itself', () => {
    render(
      <Group expanded>
        <SectionLayout.NavSubItem href="/p/1/documents/1" render={<ActiveRouterLink />}>
          Client brief
        </SectionLayout.NavSubItem>
      </Group>,
    );

    expect(screen.getByRole('link', { name: 'Client brief' })).toHaveAttribute('aria-current', 'page');
  });

  it('keeps the name of an entry with an icon', () => {
    render(
      <Group expanded>
        <SectionLayout.NavSubItem href="/p/1/settings/general" icon={<svg data-testid="icon" />}>
          General
        </SectionLayout.NavSubItem>
      </Group>,
    );

    expect(screen.getByRole('link', { name: 'General' })).toContainElement(screen.getByTestId('icon'));
    expect(screen.getByTestId('icon').closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
