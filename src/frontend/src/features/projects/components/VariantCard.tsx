import { Check, Copy, Trash2 } from 'lucide-react';
import { memo, useRef, useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button, IconButton } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { InlineEdit } from '@/components/ui/InlineEdit';
import { SortableList } from '@/components/ui/SortableList';
import { formatPercent } from '@/lib/numbers';
import { toSingleLine, variantNameSchema } from '../schemas';
import { effortWithUnit, rangeWithUnit, type EffortUnit } from '../summary/effortUnit';
import { partOf } from '../textList/shortText';
import type { ModuleItem } from '../variants/moduleItem';
import { notEstimatedText } from '../variants/moduleTexts';
import type { VariantItem, VariantStatus } from '../variants/variantItem';
import type { TotalEffort, VariantNumbers } from '../variants/variantNumbers';
import { FailureActions, RowProblem, type FailureHandlers } from './FailureActions';
import { InfoNote } from './InfoNote';
import { ModuleDot } from './ModuleDot';
import { RowSaving } from './RowSaving';
import styles from './VariantCard.module.scss';

/** What a card can ask for. Pass the same object every time, so cards that did not change need not render again */
export interface VariantCardActions extends FailureHandlers<'name'> {
  /** `version` is the variant as it was when the person started to type */
  onRename: (id: string, name: string, version: string) => void;
  onNameDraft: (variant: VariantItem, name: string | undefined, version: string) => void;
  onTick: (id: string, moduleId: string, isTicked: boolean) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onSaveAsNew: (id: string) => void;
}

/** A module as all cards show it */
export interface CardModule extends Pick<ModuleItem, 'id' | 'text' | 'color'> {
  /** The expected effort of its work items in man-hours: `null` when nothing is estimated, `undefined` while it is not known */
  effort: number | null | undefined;
}

/** What is the same on all cards. Pass the same object while nothing in it changes */
export interface CardBasics {
  /** In the order of the list of modules */
  modules: readonly CardModule[];
  /** The expected effort of the work without a module, as that of a module */
  sharedEffort: number | null | undefined;
  unit: EffortUnit;
  /** In whole percent */
  warranty: number;
}

export interface VariantCardProps {
  variant: VariantItem;
  /** All variants of the project, to refuse a taken name. Pass the same object while no name changes */
  names: readonly Pick<VariantItem, 'id' | 'name'>[];
  basics: CardBasics;
  /** `undefined` while the lists are not there */
  numbers: VariantNumbers | undefined;
  /** The other sections show it until the member chooses another one */
  isShownFirst: boolean;
  status: VariantStatus;
  /** Opens the name for editing. Another number opens it again */
  openName?: number;
  actions: VariantCardActions;
}

const normalizeName = (name: string) => toSingleLine(name).trim();

/**
 * One variant: its name, a checkbox for each module, and what it takes (FR-010). Every part stands in a row that all cards of the same line share.
 * It goes into a `SortableList.Item` inside `VariantCards`.
 */
export const VariantCard = memo(function VariantCard({ variant, names, basics, numbers, isShownFirst, status, openName, actions }: VariantCardProps) {
  const { id, name } = variant;
  const { modules, sharedEffort, unit, warranty } = basics;
  const versionAtStart = useRef(variant.version);
  const [editing, setEditing] = useState(false);
  const [openedFor, setOpenedFor] = useState<number>();
  if (openName !== undefined && openName !== openedFor) {
    setOpenedFor(openName);
    setEditing(true);
  }
  const locked = status.isNew || status.isGone;

  const validateName = (value: string) =>
    variantNameSchema(names.filter((other) => other.id !== id).map((other) => other.name)).safeParse(value).error?.issues[0]?.message;

  return (
    <fieldset className={styles.Group}>
      <legend className={styles.SrOnly}>{name}</legend>
      {/* A box of its own, because browsers give a fieldset no subgrid */}
      <div className={styles.Card} data-variant-card={id}>
      <div className={styles.Head}>
        <div className={styles.Name}>
          <SortableList.Handle />
          {status.isGone ? (
            <p className={styles.GoneName}>{name}</p>
          ) : (
            <InlineEdit
              value={name}
              label={`Name of ${name}`}
              wrap
              className={styles.NameText}
              editing={editing}
              onEditingChange={(next) => {
                if (next) {
                  versionAtStart.current = variant.version;
                }
                setEditing(next);
              }}
              normalize={normalizeName}
              validate={validateName}
              onCommit={(next) => actions.onRename(id, next, versionAtStart.current)}
              onDraftChange={(next) => actions.onNameDraft(variant, next, versionAtStart.current)}
              invalid={status.nameFailure !== undefined}
            />
          )}
        </div>
        {status.nameFailure &&
          (status.isGone ? (
            <RowProblem>
              <p>{status.nameFailure.message} Your text was not saved.</p>
              <Button size="sm" variant="secondary" onClick={() => actions.onSaveAsNew(id)}>
                Save as new variant
              </Button>
              <Button size="sm" variant="ghost" onClick={() => actions.onDiscard(id, 'name')}>
                Discard<span className={styles.SrOnly}> {name}</span>
              </Button>
            </RowProblem>
          ) : (
            <FailureActions
              id={id}
              what={partOf('name', name)}
              field="name"
              failure={status.nameFailure}
              canRetry={validateName(name) === undefined}
              actions={actions}
            />
          ))}
      </div>

      <div className={styles.Actions}>
        {isShownFirst && (
          <span className={styles.ShownFirst}>
            <Badge>Shown first</Badge>
            <InfoNote label={`Why ${name} is shown first`}>
              The other sections show this variant first, because it is the first one with a module. Change the order to show another one.
            </InfoNote>
          </span>
        )}
        <span className={styles.Saving}>{status.isSaving && <RowSaving />}</span>
        <IconButton
          label={`Duplicate ${name}`}
          icon={<Copy />}
          size="sm"
          variant="ghost"
          className={styles.Action}
          focusableWhenDisabled
          disabled={locked || status.isDuplicating}
          onClick={() => actions.onDuplicate(id)}
        />
        <IconButton
          label={`Delete ${name}`}
          icon={<Trash2 />}
          size="sm"
          variant="ghostDanger"
          className={styles.Action}
          focusableWhenDisabled
          disabled={locked}
          onClick={() => actions.onDelete(id)}
        />
      </div>

      <p className={styles.Shared}>
        <Check aria-hidden="true" className={styles.SharedIcon} />
        <span className={styles.ModuleName}>Work in every variant</span>
        <Effort unit={unit} effort={sharedEffort} />
      </p>

      {modules.map((module) => (
        <Checkbox
          key={module.id}
          className={styles.Module}
          checked={variant.moduleIds.includes(module.id)}
          disabled={status.isGone}
          onCheckedChange={(isTicked) => actions.onTick(id, module.id, isTicked)}
        >
          <span className={styles.ModuleText}>
            <ModuleDot color={module.color} size="lg" />
            <span className={styles.ModuleName}>{module.text}</span> <Effort unit={unit} effort={module.effort} />
          </span>
        </Checkbox>
      ))}

      <dl className={styles.Totals}>
        <Total name="Expected effort">{numbers && <EffortTotal unit={unit} effort={numbers.effort} />}</Total>
        <Total name={`With ${formatPercent(warranty)} warranty`}>{numbers && <EffortTotal unit={unit} effort={numbers.withWarranty} />}</Total>
        <Total name="Risk reserve">{numbers && (numbers.reserve === null ? <span className={styles.quiet}>None</span> : effortWithUnit(unit, numbers.reserve))}</Total>
      </dl>
      <p className={styles.Missing}>{numbers && numbers.notEstimatedCount > 0 && notEstimatedText(numbers.notEstimatedCount)}</p>
      </div>
    </fieldset>
  );
});

function Effort({ unit, effort }: { unit: EffortUnit; effort: number | null | undefined }) {
  return <span className={styles.Effort}>{effort === undefined ? '' : effort === null ? 'No effort' : effortWithUnit(unit, effort)}</span>;
}

function EffortTotal({ unit, effort }: { unit: EffortUnit; effort: TotalEffort | null }) {
  if (effort === null) {
    return <span className={styles.quiet}>Nothing estimated</span>;
  }
  return (
    <>
      {effortWithUnit(unit, effort.expected)}
      <span className={styles.Range}> {rangeWithUnit(unit, effort.expected, effort)}</span>
    </>
  );
}

function Total({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className={styles.Total}>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}
