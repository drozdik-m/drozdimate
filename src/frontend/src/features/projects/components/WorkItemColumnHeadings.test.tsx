import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRootRoute } from '@tanstack/react-router';
import { describe, expect, it } from 'vitest';
import { renderWithRouter } from '@/test/renderWithRouter';
import { WorkItemColumnHeadings } from './WorkItemColumnHeadings';

describe('WorkItemColumnHeadings', () => {
  it('names the columns in the order they are entered, with their unit', async () => {
    renderWithRouter(createRootRoute({ staticData: { breadcrumb: 'none' }, component: () => <WorkItemColumnHeadings projectId="p1" /> }));

    const row = await screen.findByRole('row');
    expect(
      within(row)
        .getAllByRole('columnheader', { hidden: true })
        .map((heading) => heading.getAttribute('aria-label') ?? heading.textContent),
    ).toEqual([
      'Work item',
      'Optimistic, in man-hours',
      'Most likely, in man-hours',
      'Pessimistic, in man-hours',
      'Expected, in man-hours',
      'Actions',
    ]);
  });

  it('names the column of modules in a project with modules', async () => {
    renderWithRouter(createRootRoute({ staticData: { breadcrumb: 'none' }, component: () => <WorkItemColumnHeadings projectId="p1" modules /> }));

    const row = await screen.findByRole('row');
    const headings = within(row).getAllByRole('columnheader', { hidden: true });
    expect(headings).toHaveLength(7);
    expect(headings[1]).toHaveTextContent('Module');
  });

  it('explains a column, with the link of its own project', async () => {
    renderWithRouter(createRootRoute({ staticData: { breadcrumb: 'none' }, component: () => <WorkItemColumnHeadings projectId="p1" /> }));

    await userEvent.click(await screen.findByRole('button', { name: 'About Expected' }));

    const note = await screen.findByRole('dialog', { name: 'About Expected' });
    expect(within(note).getByRole('link', { name: 'How it is calculated' })).toHaveAttribute('href', '/projects/p1/settings/estimation#calculation');
  });
});
