import type { CSSProperties } from 'react';
import type { WorkItem } from '../api';
import type { ChangeFailure } from '../changes/pendingChange';
import { workItemDescriptionMaxLength } from '../limits';
import { workItemDescriptionFormSchema } from '../schemas';
import type { WorkItemField } from '../workItems/pendingWorkItems';
import { fieldWords } from '../workItems/workItemMessages';
import { DescriptionEditor, type DescriptionEditorProps } from './DescriptionEditor';
import { FailureActions, type FailureHandlers } from './FailureActions';
import styles from './WorkItemDescriptionPanel.module.scss';

export interface WorkItemDescriptionPanelProps extends Pick<DescriptionEditorProps, 'onStore' | 'onClose' | 'onDraftChange' | 'focusOnMount'> {
  item: WorkItem;
  level: number;
  failure?: ChangeFailure;
  actions: FailureHandlers<WorkItemField>;
}

/** The description of a work item, unfolded below its row (005 FR-018) */
export function WorkItemDescriptionPanel({ item, level, failure, actions, ...editor }: WorkItemDescriptionPanelProps) {
  return (
    <DescriptionEditor
      {...editor}
      name={item.name}
      description={item.description}
      version={item.version}
      schema={workItemDescriptionFormSchema}
      maxLength={workItemDescriptionMaxLength}
      className={styles.Root}
      style={{ '--work-item-level': level } as CSSProperties}
    >
      {failure && (
        <div className={styles.Failure}>
          <FailureActions id={item.id} what={fieldWords('description', item.name)} field="description" failure={failure} actions={actions} />
        </div>
      )}
    </DescriptionEditor>
  );
}
