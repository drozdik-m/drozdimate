import { SegmentedControl, type SegmentedControlOption } from '@/components/ui/SegmentedControl';
import { formatNumber, withUnit } from '@/lib/numbers';
import { hoursPerManDay, unitNames, type EffortUnit } from '../summary/effortUnit';
import styles from './EffortUnitSwitch.module.scss';

export interface EffortUnitSwitchProps {
  unit: EffortUnit;
  onUnitChange: (unit: EffortUnit) => void;
}

const units: readonly SegmentedControlOption<EffortUnit>[] = [
  { value: 'mh', label: unitNames.mh, description: 'man-hours' },
  { value: 'md', label: unitNames.md, description: 'man-days' },
];

/** Chooses the unit of all efforts on a page, and says how the two units relate */
export function EffortUnitSwitch({ unit, onUnitChange }: EffortUnitSwitchProps) {
  return (
    <div className={styles.Root}>
      <span className={styles.Conversion}>
        {withUnit('1', unitNames.md)} = {withUnit(formatNumber(hoursPerManDay), unitNames.mh)}
      </span>
      <SegmentedControl label="Unit of effort" options={units} value={unit} onValueChange={onUnitChange} />
    </div>
  );
}
