import { Blocks, Calculator, ChevronDown, ChevronRight, Copy, Ellipsis, ListPlus, NotebookPen, Trash2 } from 'lucide-react';
import { memo, useId, useRef, useState, type ReactNode } from 'react';
import { Button, IconButton } from '@/components/ui/Button';
import { InlineEdit } from '@/components/ui/InlineEdit';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { InfoTrigger, Popover } from '@/components/ui/Popover';
import { SortableTree } from '@/components/ui/SortableTree';
import { Tooltip } from '@/components/ui/Tooltip';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';
import type { WorkItem } from '../api';
import type { EffortSums } from '../estimation/effort';
import { estimateTextsLine, type EstimateField } from '../estimation/estimate';
import { maxWorkItemLevels } from '../limits';
import { toSingleLine, workItemNameSchema } from '../schemas';
import type { WorkItemField, WorkItemStatus } from '../workItems/pendingWorkItems';
import { fieldWords } from '../workItems/workItemMessages';
import { AssignTarget } from './AssignTarget';
import { EstimateCells, type EstimateActions } from './EstimateCells';
import { FailureActions, RowProblem } from './FailureActions';
import { ModuleChip, type RowModule } from './ModuleChip';
import { OutsideMark } from './OutsideMark';
import { RowSaving } from './RowSaving';
import styles from './WorkItemRow.module.scss';

/** What a row can ask for. Pass the same object every time, so rows that did not change need not render again */
export interface WorkItemRowActions extends EstimateActions {
  onToggle: (id: string) => void;
  /** `version` is the item as it was when the person started to type */
  onRename: (id: string, name: string, version: string) => void;
  /** An empty name was confirmed and the old one returned */
  onNameEmpty: () => void;
  onNameDraft: (item: WorkItem, text: string | undefined, version: string) => void;
  /** The name opened or closed */
  onNameEditing: (id: string, editing: boolean) => void;
  onAddChild: (id: string) => void;
  /** Opens or closes the description below the row */
  onDescribe: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onRetry: (id: string, field: WorkItemField) => void;
  onDiscard: (id: string, field: WorkItemField) => void;
  onLoadLatest: (id: string, field: WorkItemField) => void;
  onSaveAsNew: (id: string) => void;
  /** Opens the choice of a module, or the note of a followed one, beside this button. Only in a project with modules */
  onModule?: (id: string, button: HTMLElement) => void;
  /** The row was pressed while several entries are being assigned. The list knows the picked module */
  onAssign?: (id: string) => void;
}

export interface WorkItemRowProps {
  item: WorkItem;
  /** Counted from 1 */
  level: number;
  isBranch: boolean;
  collapsed: boolean;
  /** How many items a collapsed branch hides */
  hiddenCount: number;
  status: WorkItemStatus;
  actions: WorkItemRowActions;
  /** The name is open because the page asked for it, as after a duplicate */
  nameOpen?: boolean;
  /** The description is open below the row */
  describing?: boolean;
  /** The area is gone, so a deleted item cannot be saved as a new one */
  areaGone?: boolean;
  /** Shows the columns O, M, P and E, the same in every row of a list */
  estimates?: boolean;
  /** What the leaves below a branch add up to, `unknown` while the chosen variant is not. Pass the same object while the numbers stay the same */
  sums?: EffortSums | 'unknown';
  /** The three numbers are open for typing, and this one gets the focus */
  estimateOpenAt?: EstimateField;
  /** The module of the item, `null` for none. Missing in a project without modules, whose rows have no place for one */
  module?: RowModule | null;
  /** Several entries are being assigned: the row is one button for that, instead of its controls. Only in a project with modules */
  assigning?: boolean;
  /** The name of the chosen variant when it does not contain the item, which is then dimmed */
  outsideOf?: string;
  /** Below the row, such as the open description */
  children?: ReactNode;
}

const normalizeName = (text: string) => toSingleLine(text).trim();
const validateName = (name: string) => workItemNameSchema.safeParse(name).error?.issues[0]?.message;

const tooDeep = `Work items can have at most ${formatNumber(maxWorkItemLevels)} levels.`;

/**
 * One slim row of the tree: handle, name, optional numbers of the estimate, and actions (FR-012, FR-013).
 * Only the name cell is indented, so every other column lines up on all levels.
 * Memoised, because one keystroke or change must not render a thousand rows (005 research R-11).
 */
export const WorkItemRow = memo(function WorkItemRow({
  item,
  level,
  isBranch,
  collapsed,
  hiddenCount,
  status,
  actions,
  nameOpen = false,
  describing = false,
  areaGone = false,
  estimates = false,
  sums,
  estimateOpenAt,
  module,
  assigning = false,
  outsideOf,
  children,
}: WorkItemRowProps) {
  const { id, name, description } = item;
  const [nameEditing, setNameEditing] = useState(false);
  const versionAtStart = useRef(item.version);
  const [estimateProblem, setEstimateProblem] = useState<string>();
  const estimateProblemId = useId();
  const locked = status.isNew || status.isGone;
  // The name is read by the button over the row, and only a branch can still be folded
  const inert = assigning || undefined;
  const menuRef = useRef<HTMLDivElement>(null);
  const hasModules = module !== undefined;
  // The item, its module, four numbers and the actions; a narrow list shows only one number
  const columns = (estimates ? 6 : 2) + (hasModules ? 1 : 0);
  const atMaxDepth = level >= maxWorkItemLevels;
  const goneFailure = status.nameFailure ?? status.descriptionFailure ?? status.estimateFailure;

  const changeNameEditing = (editing: boolean) => {
    if (editing) {
      versionAtStart.current = item.version;
    }
    setNameEditing(editing);
    actions.onNameEditing(id, editing);
  };

  const addChild = (
    <IconButton
      label={`Add child to ${name}`}
      icon={<ListPlus />}
      size="sm"
      variant="ghost"
      className={styles.Action}
      disabled={locked || atMaxDepth}
      focusableWhenDisabled
      onClick={() => actions.onAddChild(id)}
    />
  );

  return (
    <SortableTree.Item id={id} label={name} disabled={locked} className={cx(styles.Item, module && styles.withModule)}>
      <div
        role="row"
        className={cx(styles.Row, assigning && styles.assigning)}
        data-work-item={id}
        data-branch={isBranch || undefined}
        data-level={level}
        data-estimates={estimates || undefined}
        data-outside={outsideOf !== undefined || undefined}
      >
        <div role="rowheader" className={styles.NameCell}>
          {assigning && !status.isGone && <AssignTarget entry={name} onPress={() => actions.onAssign?.(id)} />}
          <div className={styles.Handle} data-part="handle" inert={inert}>
            <SortableTree.Handle />
          </div>
          <span className={styles.Guides} aria-hidden="true" />
          <span className={styles.SrOnly}>
            Level {formatNumber(level)}, {isBranch ? 'branch' : 'item'}
          </span>
          <span className={styles.Expand}>
            {isBranch && (
              <button
                type="button"
                className={styles.ExpandButton}
                aria-label={`Items under ${name}`}
                aria-expanded={!collapsed}
                // The arrow keys fold it from the button over the row
                tabIndex={assigning ? -1 : undefined}
                onClick={() => actions.onToggle(id)}
              >
                {collapsed ? <ChevronRight aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
              </button>
            )}
          </span>
          <div className={styles.Name} data-part="name" inert={inert}>
            {status.isGone ? (
              // Plain text, which can be selected and copied
              <span className={styles.GoneName}>{name}</span>
            ) : (
              <InlineEdit
                value={name}
                label={`Name of ${name}`}
                editing={nameOpen || nameEditing}
                onEditingChange={changeNameEditing}
                normalize={normalizeName}
                validate={validateName}
                onCommit={(next) => actions.onRename(id, next, versionAtStart.current)}
                onEmpty={actions.onNameEmpty}
                onDraftChange={(text) => actions.onNameDraft(item, text, versionAtStart.current)}
                invalid={status.nameFailure !== undefined}
              />
            )}
          </div>
          {outsideOf !== undefined && (
            <span className={styles.Outside}>
              <OutsideMark variant={outsideOf} />
            </span>
          )}
          {hiddenCount > 0 && (
            <span className={styles.HiddenCount}>
              <span aria-hidden="true">+{formatNumber(hiddenCount)}</span>
              <span className={styles.SrOnly}>{hiddenCount === 1 ? '1 item hidden' : `${formatNumber(hiddenCount)} items hidden`}</span>
            </span>
          )}
          {status.isSaving && <RowSaving />}
          {/* The space stays reserved, so names end at the same place */}
          <span className={styles.Info} inert={inert}>
            {description !== '' && !status.isGone && (
              <Popover label={`Description of ${name}`} trigger={<InfoTrigger label={`Show the description of ${name}`} />}>
                {description}
              </Popover>
            )}
          </span>
        </div>

        {hasModules && (
          <div role="cell" className={styles.Module} inert={inert}>
            {!status.isGone && <ModuleChip entry={name} module={module} onPress={(button) => actions.onModule?.(id, button)} />}
          </div>
        )}

        {estimates && !status.isGone && (
          <EstimateCells
            item={item}
            sums={isBranch ? sums : undefined}
            openAt={estimateOpenAt}
            locked={locked}
            typed={isBranch ? undefined : status.typedEstimate}
            problemId={estimateProblemId}
            onProblem={setEstimateProblem}
            inert={inert}
            actions={actions}
          />
        )}

        <div role="cell" className={styles.Actions} inert={inert}>
          {!status.isGone && (
            <>
              <div className={styles.Wide}>
                {atMaxDepth && !locked ? <Tooltip content={tooDeep}>{addChild}</Tooltip> : addChild}
                <IconButton
                  label={`Description of ${name}`}
                  icon={<NotebookPen />}
                  size="sm"
                  variant="ghost"
                  className={styles.Action}
                  data-part="describe"
                  aria-expanded={describing}
                  disabled={locked}
                  focusableWhenDisabled
                  onClick={() => actions.onDescribe(id)}
                />
                <IconButton
                  label={`Duplicate ${name}`}
                  icon={<Copy />}
                  size="sm"
                  variant="ghost"
                  className={styles.Action}
                  disabled={locked || status.isDuplicating}
                  focusableWhenDisabled
                  onClick={() => actions.onDuplicate(id)}
                />
                <IconButton
                  label={`Delete ${name}`}
                  icon={<Trash2 />}
                  size="sm"
                  variant="ghostDanger"
                  className={styles.Action}
                  data-part="delete"
                  disabled={locked}
                  focusableWhenDisabled
                  onClick={() => actions.onDelete(id)}
                />
              </div>
              <div ref={menuRef} className={styles.Narrow} data-part="menu">
                <Menu
                  actionsMoveFocus
                  trigger={
                    <IconButton
                      label={`Actions for ${name}`}
                      icon={<Ellipsis />}
                      size="sm"
                      variant="ghost"
                      className={styles.Action}
                      disabled={locked}
                      focusableWhenDisabled
                    />
                  }
                >
                  <MenuItem icon={<ListPlus />} disabled={atMaxDepth} note={atMaxDepth && tooDeep} onSelect={() => actions.onAddChild(id)}>
                    Add child
                  </MenuItem>
                  {estimates && !isBranch && (
                    <MenuItem icon={<Calculator />} onSelect={() => actions.onEstimateOpen(id, 'optimistic')}>
                      Estimate
                    </MenuItem>
                  )}
                  {hasModules && (
                    <MenuItem
                      icon={<Blocks />}
                      onSelect={() => {
                        const button = menuRef.current?.querySelector('button');
                        if (button) {
                          actions.onModule?.(id, button);
                        }
                      }}
                    >
                      Module
                    </MenuItem>
                  )}
                  <MenuItem icon={<NotebookPen />} onSelect={() => actions.onDescribe(id)}>
                    Description
                  </MenuItem>
                  <MenuItem icon={<Copy />} disabled={status.isDuplicating} onSelect={() => actions.onDuplicate(id)}>
                    Duplicate
                  </MenuItem>
                  <MenuItem icon={<Trash2 />} danger onSelect={() => actions.onDelete(id)}>
                    Delete
                  </MenuItem>
                </Menu>
              </div>
            </>
          )}
        </div>
      </div>

      {estimateProblem && (
        <Problem columns={columns}>
          <p id={estimateProblemId} role="alert">
            <strong>Not saved.</strong> {estimateProblem}
          </p>
        </Problem>
      )}
      {status.isGone && goneFailure && (
        <Problem columns={columns}>
          <p>
            {goneFailure.message} Your {status.nameFailure || status.descriptionFailure ? 'text' : 'estimate'} was not saved.
          </p>
          {status.descriptionFailure && <p className={styles.GoneDescription}>{description}</p>}
          {status.typedEstimate && <TypedEstimate texts={status.typedEstimate} />}
          {!areaGone && (
            <Button size="sm" variant="secondary" onClick={() => actions.onSaveAsNew(id)}>
              Save as new item
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              actions.onDiscard(id, 'name');
              actions.onDiscard(id, 'description');
              actions.onDiscard(id, 'estimate');
            }}
          >
            Discard<span className={styles.SrOnly}> {name}</span>
          </Button>
        </Problem>
      )}
      {!status.isGone && status.nameFailure && (
        <SortableTree.FullRow columns={columns}>
          <FailureActions id={id} what={fieldWords('name', name)} field="name" failure={status.nameFailure} actions={actions} />
        </SortableTree.FullRow>
      )}
      {!status.isGone && status.estimateFailure && !estimateProblem && (
        <SortableTree.FullRow columns={columns}>
          <FailureActions id={id} what={fieldWords('estimate', name)} field="estimate" failure={status.estimateFailure} canRetry={!isBranch} actions={actions}>
            {/* The cells of a branch show sums, so the typed numbers stand here */}
            {isBranch && status.typedEstimate && <TypedEstimate texts={status.typedEstimate} />}
          </FailureActions>
        </SortableTree.FullRow>
      )}
      {/* The open description shows its own problem */}
      {!status.isGone && status.descriptionFailure && !describing && (
        <SortableTree.FullRow columns={columns}>
          <FailureActions id={id} what={fieldWords('description', name)} field="description" failure={status.descriptionFailure} actions={actions} />
        </SortableTree.FullRow>
      )}

      {children && <SortableTree.FullRow columns={columns}>{children}</SortableTree.FullRow>}
    </SortableTree.Item>
  );
});

/** A message below the row, across all columns */
function Problem({ columns, children }: { columns: number; children: ReactNode }) {
  return (
    <SortableTree.FullRow columns={columns}>
      <RowProblem>{children}</RowProblem>
    </SortableTree.FullRow>
  );
}

function TypedEstimate({ texts }: { texts: NonNullable<WorkItemStatus['typedEstimate']> }) {
  return <p>Your numbers: {estimateTextsLine(texts)} (optimistic / most likely / pessimistic)</p>;
}
