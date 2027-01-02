import type { ContrastKind } from './contrast';

export interface ContrastPair {
  /** Semantic token name without the `--color-` prefix */
  foreground: string;
  background: string;
  kind: ContrastKind;
  /** Pairs WCAG exempts (disabled controls); still checked against the `ui` threshold */
  exempt?: boolean;
}

/** The colors of modules, as their tokens name them */
export const MODULE_COLORS = ['violet', 'indigo', 'blue', 'cyan', 'teal', 'olive', 'orange', 'brown', 'pink', 'gray'] as const;

/**
 * The "Contrast pairs" table from data-model.md, written as token names only.
 * The theme test and the Colors page resolve the values from the live tokens.
 */
export const CONTRAST_PAIRS: readonly ContrastPair[] = [
  { foreground: 'text', background: 'bg', kind: 'text' },
  { foreground: 'text', background: 'surface', kind: 'text' },
  { foreground: 'text-muted', background: 'bg', kind: 'text' },
  { foreground: 'text-muted', background: 'surface', kind: 'text' },
  { foreground: 'text-placeholder', background: 'surface', kind: 'text' },
  { foreground: 'text', background: 'surface-sunken', kind: 'text' },
  { foreground: 'text-muted', background: 'surface-sunken', kind: 'text' },
  { foreground: 'text-inverse', background: 'text', kind: 'text' },
  // Parts of the Summary that say what to look at next, and the column with the most important number
  { foreground: 'text', background: 'guidance-surface', kind: 'text' },
  { foreground: 'text-muted', background: 'guidance-surface', kind: 'text' },
  { foreground: 'link', background: 'guidance-surface', kind: 'text' },
  { foreground: 'danger', background: 'guidance-surface', kind: 'text' },
  { foreground: 'focus', background: 'guidance-surface', kind: 'ui' },
  { foreground: 'border', background: 'guidance-surface', kind: 'ui' },
  { foreground: 'text', background: 'highlight-surface', kind: 'text' },
  { foreground: 'text-muted', background: 'highlight-surface', kind: 'text' },
  { foreground: 'on-primary', background: 'primary', kind: 'text' },
  { foreground: 'on-primary', background: 'primary-hover', kind: 'text' },
  { foreground: 'on-primary', background: 'primary-active', kind: 'text' },
  { foreground: 'primary', background: 'bg', kind: 'ui' },
  { foreground: 'surface', background: 'primary', kind: 'ui' },
  { foreground: 'on-secondary', background: 'secondary-hover', kind: 'text' },
  { foreground: 'text', background: 'ghost-hover', kind: 'text' },
  { foreground: 'link', background: 'bg', kind: 'text' },
  { foreground: 'link', background: 'surface', kind: 'text' },
  { foreground: 'danger', background: 'bg', kind: 'text' },
  { foreground: 'danger', background: 'surface', kind: 'text' },
  { foreground: 'danger', background: 'danger-surface', kind: 'text' },
  { foreground: 'danger', background: 'danger-surface-hover', kind: 'text' },
  { foreground: 'on-danger-surface', background: 'danger-surface-hover', kind: 'text' },
  { foreground: 'success', background: 'success-surface', kind: 'text' },
  { foreground: 'warning', background: 'warning-surface', kind: 'text' },
  { foreground: 'info', background: 'info-surface', kind: 'text' },
  { foreground: 'success-on-surface', background: 'success-surface', kind: 'text' },
  { foreground: 'warning-on-surface', background: 'warning-surface', kind: 'text' },
  { foreground: 'info-on-surface', background: 'info-surface', kind: 'text' },
  { foreground: 'border', background: 'bg', kind: 'ui' },
  { foreground: 'border', background: 'surface', kind: 'ui' },
  { foreground: 'focus', background: 'bg', kind: 'ui' },
  { foreground: 'focus', background: 'surface', kind: 'ui' },
  { foreground: 'control-checked', background: 'bg', kind: 'ui' },
  { foreground: 'control-checked', background: 'surface', kind: 'ui' },
  { foreground: 'control-thumb', background: 'bg', kind: 'ui' },
  { foreground: 'control-thumb', background: 'surface', kind: 'ui' },
  { foreground: 'on-control-checked', background: 'control-checked', kind: 'ui' },
  { foreground: 'text', background: 'branch-surface', kind: 'text' },
  { foreground: 'text-muted', background: 'branch-surface', kind: 'text' },
  { foreground: 'danger', background: 'branch-surface', kind: 'text' },
  // Sums of a branch, also under the pointer, and their mark for missing estimates
  { foreground: 'text-placeholder', background: 'branch-surface', kind: 'text' },
  { foreground: 'text-placeholder', background: 'ghost-hover', kind: 'text' },
  { foreground: 'warning', background: 'branch-surface', kind: 'ui' },
  // Level marks of a tree (not shown at the moment), on rows of leaves and of branches
  ...Array.from({ length: 8 }, (_, index) => `level-${index + 1}`).flatMap((foreground): ContrastPair[] => [
    { foreground, background: 'surface', kind: 'ui' },
    { foreground, background: 'branch-surface', kind: 'ui' },
  ]),
  // Cells and badges of the risk matrix
  ...['low', 'medium', 'high'].map((level): ContrastPair => ({ foreground: `on-risk-${level}`, background: `risk-${level}`, kind: 'text' })),
  // Chips of modules. The dot and the border stand on the chip and on rows, also under the pointer
  ...MODULE_COLORS.flatMap((value): ContrastPair[] => [
    { foreground: `module-${value}-text`, background: `module-${value}-surface`, kind: 'text' },
    ...[`module-${value}-surface`, 'surface', 'branch-surface', 'outside-line', 'bg'].map(
      (background): ContrastPair => ({ foreground: `module-${value}-mark`, background, kind: 'ui' }),
    ),
  ]),
  // Entries outside the chosen variant, also where a line of the hatching runs through
  { foreground: 'text', background: 'outside-line', kind: 'text' },
  { foreground: 'text-muted', background: 'outside-line', kind: 'text' },
  { foreground: 'danger', background: 'outside-line', kind: 'text' },
  { foreground: 'text-placeholder', background: 'outside-line', kind: 'text' },
  { foreground: 'warning', background: 'outside-line', kind: 'ui' },
  ...['surface', 'branch-surface', 'outside-line', 'bg', 'ghost-hover'].map((background): ContrastPair => ({ foreground: 'text-outside', background, kind: 'text' })),
  { foreground: 'disabled-text', background: 'disabled-surface', kind: 'ui', exempt: true },
];
