import { fn } from 'storybook/test';
import type { ThreePointEstimate, WorkItem } from '../api';
import type { WorkItemRowActions } from './WorkItemRow';

// Stories only: items and actions for WorkItemDemo

/** O, P and M in the order they are entered */
export type DemoNumbers = readonly [optimistic: number, pessimistic: number, mostLikely: number];

const toEstimate = ([optimistic, pessimistic, mostLikely]: DemoNumbers): ThreePointEstimate => ({ optimistic, pessimistic, mostLikely });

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
};
