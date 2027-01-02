import { fn } from 'storybook/test';
import type { ThreePointEstimate, WorkItem } from '../api';
import type { WorkItemRowActions } from './WorkItemRow';

// Stories only: items and actions for WorkItemDemo

/** O, M and P in the order they are entered */
export type DemoNumbers = readonly [optimistic: number, mostLikely: number, pessimistic: number];

const toEstimate = ([optimistic, mostLikely, pessimistic]: DemoNumbers): ThreePointEstimate => ({ optimistic, mostLikely, pessimistic });

export interface DemoItemOptions {
  parent?: string;
  name?: string;
  description?: string;
  area?: string;
  estimate?: DemoNumbers;
}

export const demoItem = (id: string, { parent, name = id, description = '', area = 'Analysis', estimate }: DemoItemOptions = {}): WorkItem => ({
  id,
  areaId: area,
  parentWorkItemId: parent ?? null,
  name,
  description,
  version: 'v1',
  estimate: estimate ? toEstimate(estimate) : null,
  estimateVersion: 'e1',
  moduleId: null,
  moduleVersion: 'm1',
});

export const demoActions: WorkItemRowActions = {
  onToggle: fn(),
  onRename: fn(),
  onNameEmpty: fn(),
  onNameDraft: fn(),
  onNameEditing: fn(),
  onAddChild: fn(),
  onDescribe: fn(),
  onDuplicate: fn(),
  onDelete: fn(),
  onRetry: fn(),
  onDiscard: fn(),
  onLoadLatest: fn(),
  onSaveAsNew: fn(),
  onEstimateOpen: fn(),
  onEstimateClose: fn(),
  onEstimate: fn(),
  onEstimateDraft: fn(),
  onEstimateDrop: fn(),
  onModule: fn(),
};
