import { fn } from 'storybook/test';
import type { ComboboxOption } from '@/components/ui/Field';
import type { Risk } from '../api';
import { riskRules } from '../risks/pendingRisks';
import type { RiskLinkTarget, RiskRowActions } from './RiskRow';

// Stories only: risks, what they can be linked to, and actions

export const demoRisk = (id: string, risk: Partial<Risk> = {}): Risk => ({ ...riskRules.create(id, id, undefined, []), version: 'v1', ...risk });

/** The expected effort of the project in the stories */
export const demoEffort = 2529;

export const demoWorkItems: readonly ComboboxOption[] = [
  { value: 'gateway', label: 'Payment gateway', context: 'Integrations' },
  { value: 'billing', label: 'Billing system', context: 'Integrations' },
  { value: 'cleanup', label: 'Clean up duplicate accounts', context: 'Data migration' },
];

export const demoBoundaries: readonly ComboboxOption[] = [
  { value: 'eu', label: 'All data stays in the European Union.', group: 'Constraints' },
  { value: 'same', label: 'The payment gateway stays the same during the project.', group: 'Assumptions' },
];

const targets = new Map<string, RiskLinkTarget>([...demoWorkItems, ...demoBoundaries].map(({ value, label }) => [value, { id: value, name: label }]));
/** The same object every time, as a row needs it */
export const demoTarget = (id: string | null) => (id === null ? undefined : (targets.get(id) ?? { id, name: undefined }));

/** The longest text a risk can have */
export const longestRiskText =
  `${'Because the old system stores addresses as free text, many of them may be wrong, which means cleaning them by hand. '.repeat(5)}`.slice(0, 499) + '.';

export const demoRiskActions: RiskRowActions = {
  onChangeText: fn(),
  onTextEmpty: fn(),
  onTextDraft: fn(),
  onTextEditing: fn(),
  resumeText: () => undefined,
  onDetails: fn(),
  onDuplicate: fn(),
  onDelete: fn(),
  onRetry: fn(),
  onDiscard: fn(),
  onLoadLatest: fn(),
  onSaveAsNew: fn(),
  onModule: fn(),
};
