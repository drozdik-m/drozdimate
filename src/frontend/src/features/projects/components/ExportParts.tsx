import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Checkbox } from '@/components/ui/Checkbox';
import { SegmentedControl, type SegmentedControlOption } from '@/components/ui/SegmentedControl';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';
import { canBeTicked, choosePreset, offeredTicks, type ExportChoice, type ExportPreset } from '../export/exportChoice';
import { allExportParts, type ExportGroup, type ExportPart, type ExportPartId } from '../export/exportParts';
import { wordFor } from '../summary/words';
import styles from './ExportParts.module.scss';

export interface ExportPartsProps {
  /** The parts to choose from, in their groups */
  groups: readonly ExportGroup[];
  choice: ExportChoice;
  /** Parts that are known to have no content in this project */
  emptyParts: ReadonlySet<ExportPartId>;
  onPresetChange: (preset: ExportPreset) => void;
  onTickChange: (id: ExportPartId, isTicked: boolean) => void;
}

const presets: readonly SegmentedControlOption<ExportPreset>[] = [
  { value: 'developer', label: 'Developer' },
  { value: 'client', label: 'Client' },
  { value: 'custom', label: 'Custom' },
];

/** The preset and the parts of an export, each with a checkbox (017 FR-004 to FR-006, FR-008) */
export function ExportParts({ groups, choice, emptyParts, onPresetChange, onTickChange }: ExportPartsProps) {
  const [announcement, setAnnouncement] = useState('');

  return (
    <div className={styles.Root}>
      <div className={styles.Preset}>
        {/* The control has the same name for screen readers */}
        <span className={styles.PresetLabel} aria-hidden="true">
          Preset
        </span>
        <SegmentedControl
          label="Preset"
          options={presets}
          value={choice.preset}
          onValueChange={(preset) => {
            const { size } = offeredTicks(choosePreset(choice, preset).ticks, groups);
            setAnnouncement(`${formatNumber(size)} ${wordFor(size, 'part is', 'parts are')} ticked.`);
            onPresetChange(preset);
          }}
        />
        <span className={styles.SrOnly} aria-live="polite">
          {announcement}
        </span>
      </div>

      <div className={styles.Groups}>
        {groups.map(({ name, parts }) => (
          <fieldset key={name} className={styles.Group}>
            <legend className={styles.Legend}>{name}</legend>
            {parts.map((part) => (
              <PartCheckbox
                key={part.id}
                part={part}
                isTicked={choice.ticks.has(part.id)}
                isAvailable={canBeTicked(choice.ticks, part.id)}
                isEmpty={emptyParts.has(part.id)}
                onTickChange={onTickChange}
              />
            ))}
          </fieldset>
        ))}
      </div>
    </div>
  );
}

interface PartCheckboxProps {
  part: ExportPart;
  isTicked: boolean;
  isAvailable: boolean;
  isEmpty: boolean;
  onTickChange: ExportPartsProps['onTickChange'];
}

function PartCheckbox({ part: { id, name, description, detailOf, isInternal }, isTicked, isAvailable, isEmpty, onTickChange }: PartCheckboxProps) {
  const mainPart = allExportParts.find((part) => part.id === detailOf);

  return (
    <Checkbox
      className={cx(mainPart && styles.Detail)}
      checked={isTicked}
      disabled={!isAvailable}
      onCheckedChange={(checked) => onTickChange(id, checked)}
      description={
        <>
          <span className={styles.SrOnly}>
            {isInternal && 'Internal. '}
            {mainPart && `Detail of ${mainPart.name}. `}
          </span>
          {description}
          {isEmpty && (
            <>
              {' '}
              <span className={styles.Empty}>Nothing here yet.</span>
            </>
          )}
        </>
      }
    >
      <span className={styles.Name}>
        {name}
        {isInternal && (
          // The description says it to screen readers, so the name of the checkbox stays short
          <span aria-hidden="true">
            <Badge tone="muted">Internal</Badge>
          </span>
        )}
      </span>
    </Checkbox>
  );
}
