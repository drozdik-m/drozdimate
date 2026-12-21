import { SectionLayoutContent, SectionLayoutNav, SectionLayoutNavItem, SectionLayoutRoot } from './SectionLayoutParts';

export type { SectionLayoutNavItemProps, SectionLayoutNavProps } from './SectionLayoutParts';

/**
 * A page with sections that each have their own address: Root, Nav, NavItem and Content.
 * The menu is navigation (links with aria-current), not ARIA tabs (research R-09).
 */
export const SectionLayout = {
  Root: SectionLayoutRoot,
  Nav: SectionLayoutNav,
  NavItem: SectionLayoutNavItem,
  Content: SectionLayoutContent,
};
