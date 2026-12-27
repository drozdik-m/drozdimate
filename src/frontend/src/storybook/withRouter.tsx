import type { Decorator } from '@storybook/react-vite';
import { MemoryRouter } from '@/test/MemoryRouter';

/** Gives router links in a story an address */
export const withRouter: Decorator = (Story) => (
  <MemoryRouter>
    <Story />
  </MemoryRouter>
);
