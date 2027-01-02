import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { Check } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/Field';
import styles from './AssignBar.module.scss';
import { assignWordsId } from './AssignTarget';
import { ModuleDot } from './ModuleDot';
import type { ModuleOption } from './ModulePicker';

export interface AssignBarProps {
  /** In their order */
  modules: readonly ModuleOption[];
  /** The module that a pressed row gets, `null` for "No module" */
  picked: string | null;
  onPick: (moduleId: string | null) => void;
  onDone: () => void;
  /** What the last press did, for screen readers */
  announcement?: string;
}

// The radio group uses `null` for "nothing is picked"
const none = 'none';

/** Above a list whose rows are assigned one press each. It stays in view while the list scrolls (018 FR-022) */
export function AssignBar({ modules, picked, onPick, onDone, announcement }: AssignBarProps) {
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const pickedModule = modules.find(({ id }) => id === picked);

  // The keyboard starts at the choice. Which of the two controls shows depends on the width, and a hidden one takes no focus
  useEffect(() => {
    for (const control of rootRef.current?.querySelectorAll<HTMLElement>('[role="radio"][data-checked], [role="combobox"]') ?? []) {
      control.focus({ preventScroll: true });
      if (document.activeElement === control) {
        break;
      }
    }
  }, []);

  return (
    <div ref={rootRef} role="toolbar" aria-labelledby={titleId} className={styles.Root}>
      <div className={styles.Inner}>
        <div className={styles.Words}>
          <span id={titleId} className={styles.Title}>
            Assign several
          </span>
          <span>Press the entries that belong to the module.</span>
        </div>
        <Button size="sm" className={styles.Done} onClick={onDone}>
          Done
        </Button>
        <RadioGroup aria-label="Module" value={picked ?? none} onValueChange={(id) => onPick(id === none ? null : id)} className={styles.Choices}>
          {modules.map(({ id, name, color }) => (
            <Radio.Root key={id} value={id} className={styles.Choice}>
              <ModuleDot color={color} size="lg" />
              <span className={styles.Name}>{name}</span>
              <Picked />
            </Radio.Root>
          ))}
          <Radio.Root value={none} className={styles.Choice}>
            No module
            <Picked />
          </Radio.Root>
        </RadioGroup>
        <SelectField<string>
          className={styles.Select}
          label="Module"
          options={[...modules.map(({ id, name }) => ({ value: id, label: name })), { value: null, label: 'No module' }]}
          value={picked}
          onValueChange={onPick}
        />
      </div>
      <span id={assignWordsId} className={styles.SrOnly}>
        {pickedModule ? `Assign ${pickedModule.name} to` : 'Remove the module of'}
      </span>
      <div role="status" className={styles.SrOnly}>
        {announcement}
      </div>
    </div>
  );
}

function Picked() {
  return (
    <Radio.Indicator className={styles.Check}>
      <Check aria-hidden="true" />
    </Radio.Indicator>
  );
}
