import { create } from 'storybook/theming';

// Storybook's own UI cannot read CSS tokens, so these hex values mirror src/styles/tokens/_palette.scss:
// red-600 #C31432, ink-900 #240B36, paper-50 #FFF8F0. Update both when the palette changes.
export const brandTheme = create({
  base: 'light',
  brandTitle: 'Drozdimate',
  brandImage: '/brand-mark.svg',
  colorPrimary: '#C31432',
  colorSecondary: '#240B36',
  appBg: '#FFF8F0',
  textColor: '#240B36',
  fontBase: "'Space Grotesk', system-ui, sans-serif",
  fontCode: "'Space Mono', ui-monospace, monospace",
});
