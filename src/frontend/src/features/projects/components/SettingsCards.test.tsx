import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { SettingsCards } from './SettingsCards';

describe('SettingsCards', () => {
  it('leads to each page of Settings in the order of the menu, and says what is there', () => {
    render(<SettingsCards projectId="p1" />, { wrapper: MemoryRouter });

    const links = within(screen.getByRole('list', { name: 'Settings pages' })).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['General', '/projects/p1/settings/general'],
      ['Estimation', '/projects/p1/settings/estimation'],
      ['Risks', '/projects/p1/settings/risks'],
      ['Warranty', '/projects/p1/settings/warranty'],
    ]);
    expect(links[0]).toHaveAccessibleDescription('Rename the project or delete it.');
    expect(links[1]).toHaveAccessibleDescription('How wide the ranges of the estimate are, and how they are calculated.');
    expect(links[2]).toHaveAccessibleDescription('How the risk matrix turns a rating into man-hours. For reading only.');
    expect(links[3]).toHaveAccessibleDescription('Extra effort for fixing defects free of charge after delivery.');
  });

  it('has a heading for each card', () => {
    render(<SettingsCards projectId="p1" />, { wrapper: MemoryRouter });

    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['General', 'Estimation', 'Risks', 'Warranty']);
  });
});
