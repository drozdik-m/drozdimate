import { X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent } from 'react';
import { IconButton } from '@/components/ui/Button';
import { useAppForm } from '@/lib/forms';
import type { WorkItem } from '../api';
import { workItemDescriptionMaxLength } from '../limits';
import { workItemDescriptionFormSchema } from '../schemas';
import type { ChangeFailure } from '../workItems/pendingWorkItems';
import styles from './WorkItemDescriptionPanel.module.scss';
import { FailureActions, type WorkItemRowActions } from './WorkItemRow';

export interface WorkItemDescriptionPanelProps {
  item: WorkItem;
  level: number;
  /** Stores the text; `version` is the item as the person saw it */
  onStore: (text: string, version: string) => void;
  onClose: () => void;
  /** The typed text while it is not stored */
  onDraftChange: (text: string | undefined, version: string) => void;
  failure?: ChangeFailure;
  actions: Pick<WorkItemRowActions, 'onRetry' | 'onDiscard' | 'onLoadLatest'>;
  /** Off when it opens by itself, as after a failed store, so it does not take focus from other work */
  focusOnMount?: boolean;
}

/**
 * The description, unfolded below its row. Leaving the field stores the text; closing it by any means does too.
 * It stays open while the text is too long or could not be stored (FR-018).
 */
export function WorkItemDescriptionPanel({
  item,
  level,
  onStore,
  onClose,
  onDraftChange,
  failure,
  actions,
  focusOnMount = true,
}: WorkItemDescriptionPanelProps) {
  // The text and version the typed text is based on
  const [seen, setSeen] = useState({ text: item.description, version: item.version });
  const rootRef = useRef<HTMLDivElement>(null);

  const form = useAppForm({
    defaultValues: { description: seen.text },
    validators: { onChange: workItemDescriptionFormSchema },
    onSubmit: ({ value }) => {
      if (value.description !== seen.text) {
        onStore(value.description, seen.version);
        setSeen((current) => ({ ...current, text: value.description }));
      }
      onDraftChange(undefined, seen.version);
    },
  });

  // Text from outside, such as the latest version, replaces the text only while nothing newer is typed
  const lastItem = useRef(item);
  useEffect(() => {
    const previous = lastItem.current;
    lastItem.current = item;
    if (previous.description === item.description && previous.version === item.version) {
      return;
    }
    if (form.state.values.description === seen.text) {
      setSeen({ text: item.description, version: item.version });
      form.reset({ description: item.description });
    }
  }, [item, seen.text, form]);

  useEffect(() => {
    if (focusOnMount) {
      const box = rootRef.current?.querySelector('textarea');
      box?.focus();
      box?.setSelectionRange(box.value.length, box.value.length);
    }
    // Only when it appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Resolves with whether the text is on its way to the server */
  const store = async () => {
    // The person is done typing, so a problem shows now
    form.setFieldMeta('description', (meta) => ({ ...meta, isBlurred: true }));
    await form.handleSubmit();
    return form.state.isValid;
  };

  const close = async () => {
    if (await store()) {
      onClose();
    }
  };

  return (
    // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions -- it only listens to the controls inside
    <div
      ref={rootRef}
      className={styles.Root}
      style={{ '--work-item-level': level } as CSSProperties}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.stopPropagation();
          void close();
        }
      }}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          void store();
        }
      }}
    >
      <form.AppField
        name="description"
        listeners={{ onChange: ({ value }) => onDraftChange(value === seen.text ? undefined : value, seen.version) }}
      >
        {(field) => (
          <field.TextAreaField
            label="Description"
            labelContext={item.name}
            rows={3}
            maxLength={workItemDescriptionMaxLength}
            className={styles.Field}
          />
        )}
      </form.AppField>
      <IconButton label={`Close the description of ${item.name}`} icon={<X />} size="sm" variant="ghost" onClick={() => void close()} />
      {failure && (
        <div className={styles.Failure}>
          <FailureActions id={item.id} name={item.name} field="description" failure={failure} actions={actions} />
        </div>
      )}
    </div>
  );
}
