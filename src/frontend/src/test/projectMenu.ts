import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// "Risks" is a section and a page of Settings, so the menu can have two links with one name

const isEntry = (link: HTMLElement) => link.closest('ul ul') !== null;

function menuLink(name: string, matches: (link: HTMLElement) => boolean): HTMLElement {
  const menu = screen.getByRole('navigation', { name: 'Project sections' });
  const link = within(menu).getAllByRole('link', { name }).find(matches);
  if (!link) {
    throw new Error(`The menu has "${name}" only on its other level.`);
  }
  return link;
}

/** The link of a section, such as "Risks" */
export const sectionLink = (name: string) => menuLink(name, (link) => !isEntry(link));

/** The link of a settings page below "Settings", which has to be unfolded */
export const settingsPageLink = (name: string) => menuLink(name, isEntry);

export const goToSection = (name: string) => userEvent.click(sectionLink(name));

export const goToSettingsPage = (name: string) => userEvent.click(settingsPageLink(name));
