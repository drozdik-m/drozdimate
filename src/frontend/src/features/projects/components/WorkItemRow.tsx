import { ChevronDown, ChevronRight, Copy, Ellipsis, ListPlus, LoaderCircle, NotebookPen, Trash2 } from 'lucide-react';
import { memo, useRef, useState, type ReactNode } from 'react';
import { Button, IconButton } from '@/components/ui/Button';
import { InlineEdit } from '@/components/ui/InlineEdit';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { InfoTrigger, Popover } from '@/components/ui/Popover';
import { SortableTree } from '@/components/ui/SortableTree';
import { Tooltip } from '@/components/ui/Tooltip';
import { cx } from '@/lib/cx';
import type { WorkItem } from '../api';
import { maxWorkItemLevels } from '../limits';
import { toSingleLine, workItemNameSchema } from '../schemas';
import type { ChangeFailure, WorkItemStatus } from '../workItems/pendingWorkItems';
import styles from './WorkItemRow.module.scss';

export type WorkItemField = 'name' | 'description';

/** What a row can ask for. Pass the same object every time, so rows that did not change need not render again */
export interface WorkItemRowActions {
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
  /** Number cells of equal width between the name and the actions, the same number in every row */
  cells?: ReactNode;
  /** Below the row, such as the open description */
  children?: ReactNode;
}

const normalizeName = (text: string) => toSingleLine(text).trim();
const validateName = (name: string) => workItemNameSchema.safeParse(name).error?.issues[0]?.message;

const tooDeep = `Work items can have at most ${maxWorkItemLevels} levels.`;

/**
 * One slim row of the tree: handle, name, optional number cells and actions (FR-012, FR-013).
 * Only the name cell is indented, so every other column lines up on all levels.
 * Memoised, because one keystroke or change must not render a thousand rows (research R-11).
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
  cells,
  children,
}: WorkItemRowProps) {
  const { id, name, description } = item;
  const [nameEditing, setNameEditing] = useState(false);
  const versionAtStart = useRef(item.version);
  const locked = status.isNew || status.isGone;
  const atMaxDepth = level >= maxWorkItemLevels;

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
    <SortableTree.Item id={id} label={name} disabled={locked} className={styles.Item}>
      <div className={styles.Row} data-work-item={id} data-branch={isBranch || undefined} data-level={level}>
        <div data-part="handle">
          <SortableTree.Handle />
        </div>

        <div className={styles.NameCell}>
          <span className={styles.Guides} aria-hidden="true" />
          <span className={styles.SrOnly}>
            Level {level}, {isBranch ? 'branch' : 'item'}
          </span>
          <span className={styles.Expand}>
            {isBranch && (
              <button
                type="button"
                className={styles.ExpandButton}
                aria-label={`Items under ${name}`}
                aria-expanded={!collapsed}
                onClick={() => actions.onToggle(id)}
              >
                {collapsed ? <ChevronRight aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
              </button>
            )}
          </span>
          <div className={styles.Name} data-part="name">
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
          {hiddenCount > 0 && (
            <span className={styles.HiddenCount}>
              <span aria-hidden="true">+{hiddenCount}</span>
              <span className={styles.SrOnly}>{hiddenCount === 1 ? '1 item hidden' : `${hiddenCount} items hidden`}</span>
            </span>
          )}
          {status.isSaving && (
            <span className={styles.Saving}>
              <LoaderCircle aria-hidden="true" />
              <span className={styles.SrOnly}>Saving</span>
            </span>
          )}
          {/* The space stays reserved, so names end at the same place */}
          <span className={styles.Info}>
            {description !== '' && !status.isGone && (
              <Popover label={`Description of ${name}`} trigger={<InfoTrigger label={`Show the description of ${name}`} />}>
                {description}
              </Popover>
            )}
          </span>
        </div>

        {cells && <div className={styles.Cells}>{cells}</div>}

        <div className={styles.Actions}>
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
              <div className={styles.Narrow} data-part="menu">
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

      {status.isGone && (status.nameFailure ?? status.descriptionFailure) && (
        <div className={styles.Problem}>
          <p>{(status.nameFailure ?? status.descriptionFailure)?.message} Your text was not saved.</p>
          {status.descriptionFailure && <p className={styles.GoneDescription}>{description}</p>}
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
            }}
          >
            Discard<span className={styles.SrOnly}> {name}</span>
          </Button>
        </div>
      )}
      {!status.isGone && status.nameFailure && <FailureActions id={id} name={name} field="name" failure={status.nameFailure} actions={actions} />}
      {/* The open description shows its own problem */}
      {!status.isGone && status.descriptionFailure && !describing && (
        <FailureActions id={id} name={name} field="description" failure={status.descriptionFailure} actions={actions} />
      )}

      {children}
    </SortableTree.Item>
  );
});

interface FailureActionsProps {
  id: string;
  name: string;
  field: WorkItemField;
  failure: ChangeFailure;
  actions: Pick<WorkItemRowActions, 'onRetry' | 'onDiscard' | 'onLoadLatest'>;
}

/** Why a text is not stored and what can be done about it. A toast has announced it already */
export function FailureActions({ id, name, field, failure, actions }: FailureActionsProps) {
  const context = <span className={styles.SrOnly}> {field === 'name' ? `the name ${name}` : `the description of ${name}`}</span>;

  return (
    <div className={cx(styles.Problem)}>
      <p>
        <strong>Not saved.</strong> {failure.message}
      </p>
      {failure.reason === 'changed' ? (
        <Button size="sm" variant="secondary" onClick={() => actions.onLoadLatest(id, field)}>
          Load latest{context}
        </Button>
      ) : (
        <>
          <Button size="sm" variant="secondary" onClick={() => actions.onRetry(id, field)}>
            Retry{context}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => actions.onDiscard(id, field)}>
            Discard{context}
          </Button>
        </>
      )}
    </div>
  );
}
