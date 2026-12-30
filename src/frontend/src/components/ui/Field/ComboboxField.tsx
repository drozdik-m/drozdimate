import { Combobox } from '@base-ui/react/combobox';
import { Check, ChevronDown } from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';
import styles from './ComboboxField.module.scss';
import { Field } from './Field';
import fieldStyles from './Field.module.scss';
import listStyles from './SelectField.module.scss';

export interface ComboboxOption {
  value: string;
  label: string;
  /** A second line in the open list, such as where a work item is */
  context?: string;
  /** The heading it stands under. Options of a group follow each other */
  group?: string;
}

export interface ComboboxFieldProps {
  label: string;
  /** Read after the label by screen readers only, such as the name of the edited row */
  labelContext?: string;
  /** Any number of them; only the first matches are shown */
  options: readonly ComboboxOption[];
  /** The chosen one, or `null` */
  value: string | null;
  /** An option was chosen, or the choice removed */
  onValueChange: (value: string | null) => void;
  /** Shown for a chosen value that is not among the options */
  unknownLabel: string;
  /** The button that removes the choice */
  removeLabel: string;
  placeholder?: string;
  description?: ReactNode;
  /** When set, the field is invalid and shows this message */
  error?: string;
  disabled?: boolean;
  name?: string;
  onBlur?: () => void;
  /** Goes on Field.Root */
  className?: string;
}

/** More are not read, and rendering a thousand options would take longer than typing a letter */
const maxShown = 50;

// A type, because Base UI's groups have an index signature
type OptionGroup = {
  label: string | undefined;
  items: ComboboxOption[];
};

function grouped(options: readonly ComboboxOption[]): OptionGroup[] {
  const groups: OptionGroup[] = [];
  for (const option of options) {
    const last = groups[groups.length - 1] as OptionGroup | undefined;
    if (last && last.label === option.group) {
      last.items.push(option);
    } else {
      groups.push({ label: option.group, items: [option] });
    }
  }
  return groups;
}

/**
 * Label and one choice out of many, found by typing any part of its name; letter case and accents do not matter.
 * Leaving with other text returns to the choice, because nothing was chosen.
 */
export function ComboboxField({
  label,
  labelContext,
  options,
  value,
  onValueChange,
  unknownLabel,
  removeLabel,
  placeholder = 'Type to search…',
  description,
  error,
  disabled,
  name,
  onBlur,
  className,
}: ComboboxFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const chosen = useMemo(
    () => (value === null ? null : (options.find((option) => option.value === value) ?? { value, label: unknownLabel })),
    [options, value, unknownLabel],
  );

  // While the text is that of the choice, all options match
  const { contains } = Combobox.useFilter({ value: chosen, sensitivity: 'base' });
  const matches = useMemo(() => options.filter((option) => contains(option, query, ({ label: text }) => text)), [options, query, contains]);
  const shownGroups = useMemo(() => grouped(matches.slice(0, maxShown)), [matches]);
  const allGroups = useMemo(() => grouped(options), [options]);

  return (
    <Field.Root className={className} invalid={Boolean(error)} disabled={disabled}>
      <Field.Label>
        {label}
        {labelContext && <span className={fieldStyles.SrOnly}> of {labelContext}</span>}
      </Field.Label>
      <Combobox.Root<ComboboxOption>
        items={allGroups}
        filteredItems={shownGroups}
        value={chosen}
        isItemEqualToValue={(item, other) => item.value === other.value}
        // An emptied input is not a choice; the button below removes one
        onValueChange={(option) => option && option.value !== value && onValueChange(option.value)}
        onInputValueChange={setQuery}
        name={name}
        autoHighlight
      >
        <Combobox.InputGroup className={styles.Group}>
          <Combobox.Input
            ref={inputRef}
            placeholder={placeholder}
            className={cx(fieldStyles.Control, styles.Input)}
            onBlur={onBlur}
            // Typing replaces the chosen name
            onFocus={(event) => event.currentTarget.select()}
            // While the list is closed, Escape belongs to the panel around the field, and must not empty the input
            onKeyDown={(event) => {
              if (event.key === 'Escape' && event.currentTarget.getAttribute('aria-expanded') !== 'true') {
                event.preventBaseUIHandler();
              }
            }}
          />
          <Combobox.Trigger className={styles.Trigger} aria-label={`Show the options for ${label}`}>
            <ChevronDown aria-hidden="true" />
          </Combobox.Trigger>
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner align="start" sideOffset={4} collisionPadding={8} className={listStyles.Positioner}>
            <Combobox.Popup className={cx(listStyles.Popup, styles.Popup)}>
              <Combobox.Empty className={styles.Empty}>Nothing matches.</Combobox.Empty>
              <Combobox.List className={listStyles.List}>
                {(group: OptionGroup) => (
                  <Combobox.Group key={group.label ?? ''} items={group.items}>
                    {group.label && <Combobox.GroupLabel className={styles.GroupLabel}>{group.label}</Combobox.GroupLabel>}
                    <Combobox.Collection>
                      {(option: ComboboxOption) => (
                        <Combobox.Item key={option.value} value={option} className={listStyles.Item}>
                          <span className={listStyles.Check}>
                            <Combobox.ItemIndicator>
                              <Check aria-hidden="true" />
                            </Combobox.ItemIndicator>
                          </span>
                          <span className={listStyles.ItemText}>
                            {option.label}
                            {option.context && <span className={listStyles.Explanation}> {option.context}</span>}
                          </span>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                )}
              </Combobox.List>
              <Combobox.Status className={styles.Status}>
                {matches.length > maxShown ? (
                  `${formatNumber(maxShown)} of ${formatNumber(matches.length)} shown. Type more to narrow the list.`
                ) : (
                  matches.length > 0 && <span className={fieldStyles.SrOnly}>{matches.length === 1 ? '1 result' : `${formatNumber(matches.length)} results`}</span>
                )}
              </Combobox.Status>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {chosen && !disabled && (
        <Button
          size="sm"
          variant="ghost"
          className={styles.Remove}
          onClick={() => {
            // The button disappears with the choice
            inputRef.current?.focus();
            onValueChange(null);
          }}
        >
          {removeLabel}
          {labelContext && <span className={fieldStyles.SrOnly}> of {labelContext}</span>}
        </Button>
      )}
      {description && <Field.Description>{description}</Field.Description>}
      {/* match always shows the message; the caller decides when there is an error */}
      {error && <Field.Error match>{error}</Field.Error>}
    </Field.Root>
  );
}
