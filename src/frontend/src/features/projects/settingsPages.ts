import { Calculator, ShieldAlert, SlidersHorizontal, Wrench } from 'lucide-react';

/**
 * The pages of a project's Settings, in the order of the menu (014 research R-02).
 * The menu, the breadcrumbs, the cards of the overview and the headings all come from here. A page without a route does not compile.
 */
export const settingsPages = {
  general: { path: 'general', icon: SlidersHorizontal, text: 'General', description: 'Rename the project or delete it.' },
  estimation: {
    path: 'estimation',
    icon: Calculator,
    text: 'Estimation',
    description: 'How wide the ranges of the estimate are, and how they are calculated.',
  },
  risks: {
    path: 'risks',
    icon: ShieldAlert,
    text: 'Risks',
    description: 'How the risk matrix turns a rating into man-hours. For reading only.',
  },
  warranty: {
    path: 'warranty',
    icon: Wrench,
    text: 'Warranty',
    description: 'Extra effort for fixing defects free of charge after delivery.',
  },
} as const;

export type SettingsPage = (typeof settingsPages)[keyof typeof settingsPages];
