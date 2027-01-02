import { useEffect } from 'react';
import { useAppForm } from '@/lib/forms';
import type { ChangeFailure } from '../changes/pendingChange';
import { moduleDescriptionMaxLength } from '../limits';
import { moduleDescriptionFormSchema } from '../schemas';
import type { TextField } from '../textList/pendingTexts';
import { partOf } from '../textList/shortText';
import { moduleColors, type ModuleColor } from '../variants/moduleColors';
import type { ModuleItem } from '../variants/moduleItem';
import styles from './BoundaryDetailsPanel.module.scss';
import { DescriptionEditor, type DescriptionEditorProps } from './DescriptionEditor';
import { FailureActions, type FailureHandlers } from './FailureActions';
import { ModuleDot } from './ModuleDot';

export interface ModuleDetailsPanelProps extends Pick<DescriptionEditorProps, 'onStore' | 'onClose' | 'onDraftChange' | 'focusOnMount' | 'resume'> {
  module: ModuleItem;
  /** Stores the choice at once */
  onColorChange: (color: ModuleColor) => void;
  /** Why the description is not stored */
  failure?: ChangeFailure;
  actions: FailureHandlers<TextField>;
}

/** The description and the color of a module, unfolded below its row. Each is stored on its own */
export function ModuleDetailsPanel({ module, onColorChange, failure, actions, ...editor }: ModuleDetailsPanelProps) {
  const { id, text: name, color } = module;

  return (
    <DescriptionEditor
      {...editor}
      name={name}
      label="Description (optional)"
      hint="What the module contains. Write it so that it also reads as an exclusion: when a variant leaves the module out, the export lists it under what is not included. Example: Uploading, cropping and storing a photo of the user."
      description={module.description}
      version={module.version}
      schema={moduleDescriptionFormSchema}
      maxLength={moduleDescriptionMaxLength}
      closeLabel={`Close the details of ${name}`}
      className={styles.Root}
    >
      {failure && (
        <div className={styles.Failure}>
          <FailureActions id={id} what={partOf('description', name)} field="description" failure={failure} actions={actions} />
        </div>
      )}
      <div className={styles.Source}>
        <ColorForm color={color} onChange={onColorChange} />
      </div>
    </DescriptionEditor>
  );
}

const colorOptions = moduleColors.map(({ value, name }) => ({ value, label: name, icon: <ModuleDot color={value} size="lg" /> }));

/** A form of its own, so a description over the limit does not block the choice */
function ColorForm({ color, onChange }: { color: ModuleColor; onChange: (color: ModuleColor) => void }) {
  const form = useAppForm({ defaultValues: { color } });

  // Another choice from outside, or the stored one again after a refusal
  useEffect(() => {
    if (form.state.values.color !== color) {
      form.reset({ color });
    }
  }, [form, color]);

  return (
    <form.AppField name="color" listeners={{ onChange: ({ value }) => value !== color && onChange(value) }}>
      {(field) => <field.RadioGroupField<ModuleColor> label="Color" options={colorOptions} />}
    </form.AppField>
  );
}
