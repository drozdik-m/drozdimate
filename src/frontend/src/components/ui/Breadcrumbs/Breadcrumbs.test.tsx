import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Folder, Folders, Layers } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Breadcrumbs, type BreadcrumbItem } from './Breadcrumbs';

const projects: BreadcrumbItem = { id: 'projects', icon: <Folders />, text: 'Projects', href: '/' };
const garden: BreadcrumbItem = { id: 'project', icon: <Folder />, text: 'Garden', href: '/projects/1' };
const areas: BreadcrumbItem = { id: 'areas', icon: <Layers />, text: 'Areas', href: '/projects/1/areas' };

describe('Breadcrumbs', () => {
  it('lists the pages in order inside a navigation area of its own', () => {
    render(<Breadcrumbs items={[projects, garden, areas]} />);

    const list = within(screen.getByRole('navigation', { name: 'Breadcrumbs' })).getByRole('list');
    expect(list.tagName).toBe('OL');
    expect(within(list).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Projects', 'Garden', 'Areas']);
  });

  it('links every page but the current one', () => {
    render(<Breadcrumbs items={[projects, garden, areas]} />);

    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/', '/projects/1']);
    expect(screen.getByRole('link', { name: 'Garden' })).not.toHaveAttribute('aria-current');
    expect(screen.getByText('Areas').closest('[aria-current="page"]')).toBeInTheDocument();
  });

  it('shows a single page without a link', () => {
    render(<Breadcrumbs items={[projects]} />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Projects').closest('[aria-current="page"]')).toBeInTheDocument();
  });

  it('hides icons and separators from assistive technology', () => {
    const { container } = render(<Breadcrumbs items={[projects, garden, areas]} />);

    const graphics = [...container.querySelectorAll('svg')];
    // Three icons and two separators
    expect(graphics).toHaveLength(5);
    expect(graphics.every((graphic) => graphic.closest('[aria-hidden="true"]') !== null)).toBe(true);
  });

  it('renders a parent through the given element', () => {
    render(<Breadcrumbs items={[{ ...projects, render: ({ children, ...props }) => <a {...props} data-router="yes">{children}</a> }, areas]} />);

    const link = screen.getByRole('link', { name: 'Projects' });
    expect(link).toHaveAttribute('data-router', 'yes');
    expect(link).toHaveAttribute('href', '/');
  });

  it('reaches the parents with the keyboard', async () => {
    render(<Breadcrumbs items={[projects, garden, areas]} />);

    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Projects' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Garden' })).toHaveFocus();
    await userEvent.tab();
    expect(document.body).toHaveFocus();
  });

  it('renders nothing without pages', () => {
    const { container } = render(<Breadcrumbs items={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
