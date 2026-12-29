import { useLocation } from '@tanstack/react-router';
import { useState } from 'react';

export interface SubmenuOptions {
  /** What can be open below the section without unfolding its entries, such as "new" */
  quiet?: readonly string[];
}

/**
 * The folding of a section with a second level in the menu (014 data-model). `root` is the address of the section.
 * Key the menu by project, so another project starts anew.
 */
export function useSubmenu(root: string, { quiet = [] }: SubmenuOptions = {}) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const isInside = pathname === root || pathname.startsWith(`${root}/`);
  /** What is open below the section's own page, such as a document's id, or nothing */
  const opened = isInside ? pathname.slice(root.length + 1) : '';

  const [expanded, setExpanded] = useState(isInside);
  const [previous, setPrevious] = useState({ pathname, isInside });
  // Entering the section or opening an entry unfolds the entries. Everything else leaves them as the person chose
  if (previous.pathname !== pathname) {
    setPrevious({ pathname, isInside });
    if (isInside && (!previous.isInside || (opened !== '' && !quiet.includes(opened)))) {
      setExpanded(true);
    }
  }

  return { opened, expanded, setExpanded };
}
