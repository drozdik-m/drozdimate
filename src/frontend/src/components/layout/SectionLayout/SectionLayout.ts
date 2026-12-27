import {
  SectionLayoutContent,
  SectionLayoutNav,
  SectionLayoutNavGroup,
  SectionLayoutNavItem,
  SectionLayoutNavSubItem,
  SectionLayoutRoot,
} from './SectionLayoutParts';

export type {
  SectionLayoutNavGroupProps,
  SectionLayoutNavItemProps,
  SectionLayoutNavProps,
  SectionLayoutNavSubItemProps,
} from './SectionLayoutParts';

/**
 * A page with sections that each have their own address: Root, Nav, NavItem and Content.
 * A section with pages of its own is a NavGroup with a NavSubItem for each page.
 * The menu is navigation (links with aria-current), not ARIA tabs (research R-09).
 */
export const SectionLayout = {
  Root: SectionLayoutRoot,
  Nav: SectionLayoutNav,
  NavItem: SectionLayoutNavItem,
  NavGroup: SectionLayoutNavGroup,
  NavSubItem: SectionLayoutNavSubItem,
  Content: SectionLayoutContent,
};
