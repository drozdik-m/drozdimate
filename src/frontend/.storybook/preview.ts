import { createElement } from 'react';
import type { Decorator, Preview } from '@storybook/react-vite';
// The same global entry as src/main.tsx, so stories render exactly like the app (FR-012)
import '../src/styles/index.scss';
import styles from '../src/storybook/preview.module.scss';
import { viewports } from '../src/storybook/viewports';
import { brandTheme } from './theme';

const withLightTheme: Decorator = (Story) => {
  document.documentElement.dataset.theme = 'light';
  return createElement('div', { className: styles.Frame }, createElement(Story));
};

const preview: Preview = {
  decorators: [withLightTheme],
  parameters: {
    layout: 'padded',
    viewport: { options: viewports },
    // Docs pages use the brand fonts, which the global entry above loads into the preview
    docs: { theme: brandTheme },
    // An axe violation fails the story test (FR-016)
    a11y: {
      test: 'error',
      // Base UI surrounds open popups with hidden elements that pass focus on at once; axe takes them for controls
      context: { exclude: ['[data-base-ui-focus-guard]'] },
    },
  },
};

export default preview;
