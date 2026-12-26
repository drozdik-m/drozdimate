import { MINIMAL_VIEWPORTS } from 'storybook/viewport';

/** The widths where layouts change, besides Storybook's own ones. Tests run stories at these widths too */
export const viewports = {
  ...MINIMAL_VIEWPORTS,
  width768: { name: 'Tablet upright (768)', styles: { width: '48rem', height: '64rem' }, type: 'tablet' },
  width960: { name: 'Half of a large screen (960)', styles: { width: '60rem', height: '64rem' }, type: 'desktop' },
  width1024: { name: 'Tablet lying (1024)', styles: { width: '64rem', height: '48rem' }, type: 'tablet' },
  width1280: { name: 'Laptop (1280)', styles: { width: '80rem', height: '50rem' }, type: 'desktop' },
} as const;
