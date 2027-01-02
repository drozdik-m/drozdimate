import { fn } from 'storybook/test';
import type { Boundary, ProjectDocumentListItem } from '../api';
import type { BoundaryRowActions } from './BoundaryRow';

// Stories only: boundaries, documents and actions

export const demoBoundary = (id: string, boundary: Partial<Boundary> = {}): Boundary => ({
  id,
  type: 'constraint',
  text: id,
  description: '',
  sourceDocumentId: null,
  version: 'v1',
  moduleId: null,
  moduleVersion: 'm1',
  ...boundary,
});

const demoDocument = (id: string, name: string, state: ProjectDocumentListItem['state'] = 'current'): ProjectDocumentListItem => ({
  id,
  name,
  shortDescription: '',
  origin: '',
  state,
  position: 1,
  lastChangedAt: '2026-01-01T08:00:00Z',
  lastChangedBy: 'Test',
  version: 'v1',
});

export const demoDocuments = [
  demoDocument('brief', 'Project brief'),
  demoDocument('notes', 'Meeting notes of March', 'outdated'),
  demoDocument('long', 'Requirements for the customer portal, billing, metering and the migration of all existing contracts', 'outdated'),
];

/** The longest text a boundary can have */
export const longestText =
  `${'The portal shows only what the billing system knows, and changes nothing there without a confirmation. '.repeat(5)}`.slice(0, 499) + '.';

export const demoActions: BoundaryRowActions = {
  onChangeText: fn(),
  onTextEmpty: fn(),
  onTextDraft: fn(),
  onTextEditing: fn(),
  resumeText: () => undefined,
  onChangeType: fn(),
  onDetails: fn(),
  onDuplicate: fn(),
  onDelete: fn(),
  onRetry: fn(),
  onDiscard: fn(),
  onLoadLatest: fn(),
  onSaveAsNew: fn(),
  onModule: fn(),
};
