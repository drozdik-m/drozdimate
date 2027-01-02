import { Blocks, Copy, Ellipsis, NotebookPen, Trash2 } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { Button, IconButton, type IconButtonProps } from '@/components/ui/Button';
import { InlineEdit } from '@/components/ui/InlineEdit';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { InfoTrigger, Popover } from '@/components/ui/Popover';
import { SortableTree } from '@/components/ui/SortableTree';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';
import { toSingleLine } from '../schemas';
import type { TextField, TextStatus } from '../textList/pendingTexts';
import { partOf, shortText } from '../textList/shortText';
import type { TextItem } from '../textList/textList';
import { AssignTarget } from './AssignTarget';
import { FailureActions, RowProblem, type FailureHandlers } from './FailureActions';
import { ModuleChip, type RowModule } from './ModuleChip';
import { OutsideMark } from './OutsideMark';
import { RowSaving } from './RowSaving';
import styles from './TextRow.module.scss';

/** What a row can ask for. Pass the same object every time, so rows that did not change need not render again */
export interface TextRowActions<Item extends TextItem = TextItem, Field extends string = TextField> extends FailureHandlers<Field> {
  /** `version` is the entry as it was when the person started to type */
  onChangeText: (id: string, text: string, version: string) => void;
  /** An empty text was confirmed and the old one returned */
  onTextEmpty: () => void;
  onTextDraft: (item: Item, text: string | undefined, version: string) => void;
  /** The text opened or closed */
  onTextEditing: (id: string, editing: boolean) => void;
  /** What is typed in the text of an entry that moved to another group while it was open, which makes its row anew */
  resumeText: (id: string) => { text: string; version: string } | undefined;
  /** Opens or closes the details below the row */
  onDetails: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onSaveAsNew: (id: string) => void;
  /** Opens the choice of a module, or the note of a followed one, beside this button. Only in a project with modules */
  onModule?: (id: string, button: HTMLElement) => void;
  /** The row was pressed while several entries are being assigned. The list knows the picked module */
  onAssign?: (id: string) => void;
}

/** What is the same for all rows of one kind */
export interface TextRowKind<Field extends string> {
  /** One entry within a sentence, such as "boundary" */
  noun: string;
  plural: string;
  /** What the text is called, "text" by default */
  textWord?: string;
  /** Off when an entry cannot be duplicated */
  canDuplicate?: boolean;
  /** Checks a text and gives it back as it is stored */
  schema: z.ZodType<string, string>;
  /** What can hold text that is not stored after someone else deleted the entry */
  fields: readonly Field[];
}

export interface TextRowProps<Item extends TextItem, Field extends string> {
  item: Item;
  kind: TextRowKind<Field>;
  status: TextStatus;
  actions: TextRowActions<Item, Field | TextField>;
  /** The text is open because the page asked for it, as after a duplicate */
  textOpen?: boolean;
  /** The details are open below the row */
  detailsOpen: boolean;
  /** Places the columns */
  className: string;
  /** Before the text, such as a color */
  textStart?: ReactNode;
  /** More columns between the information icon and the actions */
  columns?: ReactNode;
  /** The project has modules, so the menu of narrow lists offers the choice */
  hasModules?: boolean;
  /** Several entries are being assigned: the row is one button for that, instead of its controls. Only in a project with modules */
  assigning?: boolean;
  /** The name of the chosen variant when it does not contain the entry, which is then dimmed */
  outsideOf?: string;
  /** An action before the others, where there is room for all of them */
  firstAction?: ReactNode;
  /** The same action for the menu of narrow lists */
  firstMenuItems?: ReactNode;
  /** Why the text or something else typed for an entry that is gone is not stored; by default that of the text or the description */
  goneMessage?: string;
  /** What else was typed for an entry that is gone */
  goneDetails?: ReactNode;
  /** Below the row, such as the open details */
  children?: ReactNode;
}

/** A quiet button of a row. It stays reachable by keyboard while it cannot be used */
export function RowAction(props: Omit<IconButtonProps, 'size' | 'className' | 'focusableWhenDisabled'>) {
  return <IconButton variant="ghost" {...props} size="sm" className={styles.Action} focusableWhenDisabled />;
}

export interface TextRowModuleProps {
  /** The id and the text of the entry */
  id: string;
  text: string;
  /** `null` for none */
  module: RowModule | null;
  onModule: TextRowActions['onModule'];
}

/** The module of an entry, one of the `columns` of its row */
export function TextRowModule({ id, text, module, onModule }: TextRowModuleProps) {
  return (
    <div className={cx(styles.Module, module === null && styles.noModule)}>
      <ModuleChip entry={shortText(text)} module={module} onPress={(button) => onModule?.(id, button)} />
    </div>
  );
}

const normalizeText = (text: string) => toSingleLine(text).trim();

/**
 * One entry of a list of texts: handle, text on as many lines as it needs, description, columns of its kind and actions (010 research R-12).
 * Each kind of row wraps it in `memo`, because one keystroke or change must not render hundreds of rows.
 */
export function TextRow<Item extends TextItem, Field extends string>({
  item,
  kind,
  status,
  actions,
  textOpen = false,
  detailsOpen,
  className,
  textStart,
  columns,
  hasModules = false,
  assigning = false,
  outsideOf,
  firstAction,
  firstMenuItems,
  goneMessage = (status.textFailure ?? status.descriptionFailure)?.message,
  goneDetails,
  children,
}: TextRowProps<Item, Field>) {
  const { id, text, description } = item;
  const [resumed] = useState(() => actions.resumeText(id));
  const [textEditing, setTextEditing] = useState(resumed !== undefined);
  const versionAtStart = useRef(resumed?.version ?? item.version);
  const menuRef = useRef<HTMLDivElement>(null);
  const { textWord = 'text', canDuplicate = true } = kind;
  const name = shortText(text);
  const locked = status.isNew || status.isGone;
  // The text is read by the button over the row, and nothing else can be reached
  const inert = assigning || undefined;

  const validateText = (value: string) => kind.schema.safeParse(value).error?.issues[0]?.message;

  const changeEditing = (editing: boolean) => {
    if (editing) {
      versionAtStart.current = item.version;
    }
    setTextEditing(editing);
    actions.onTextEditing(id, editing);
  };

  return (
    <SortableTree.Item id={id} label={name} disabled={locked} className={styles.Item}>
      <div className={cx(styles.Row, assigning && styles.assigning, className)} data-text-row={id} data-outside={outsideOf !== undefined || undefined}>
        {assigning && !status.isGone && <AssignTarget entry={name} onPress={() => actions.onAssign?.(id)} />}
        <div className={styles.Handle} data-part="handle" inert={inert}>
          <SortableTree.Handle />
        </div>
        <div className={styles.Text} data-part="text" inert={inert}>
          {textStart && <span className={styles.TextStart}>{textStart}</span>}
          {status.isGone ? (
            // Plain text, which can be selected and copied
            <p className={styles.GoneText}>{text}</p>
          ) : (
            <InlineEdit
              value={text}
              label={`${textWord.charAt(0).toUpperCase()}${textWord.slice(1)} of ${name}`}
              wrap
              editing={textOpen || textEditing}
              onEditingChange={changeEditing}
              startText={resumed?.text}
              normalize={normalizeText}
              validate={validateText}
              onCommit={(next) => actions.onChangeText(id, next, versionAtStart.current)}
              onEmpty={actions.onTextEmpty}
              onDraftChange={(next) => actions.onTextDraft(item, next, versionAtStart.current)}
              invalid={status.textFailure !== undefined}
            />
          )}
          {outsideOf !== undefined && <OutsideMark variant={outsideOf} />}
        </div>
        {/* These spaces stay reserved, so a text never breaks differently while it is being stored */}
        <span className={styles.Saving}>{status.isSaving && <RowSaving />}</span>
        <span className={styles.Info} inert={inert}>
          {description !== '' && !status.isGone && (
            <Popover label={`Description of ${name}`} trigger={<InfoTrigger label={`Show the description of ${name}`} />}>
              {description}
            </Popover>
          )}
        </span>
        {!status.isGone && (
          <div className={styles.Columns} inert={inert}>
            {columns}
          </div>
        )}

        {!status.isGone && (
          <div className={styles.Actions} inert={inert}>
            <div className={styles.Wide}>
              {firstAction}
              <RowAction
                label={`Details of ${name}`}
                icon={<NotebookPen />}
                data-part="details"
                aria-expanded={detailsOpen}
                disabled={locked}
                onClick={() => actions.onDetails(id)}
              />
              {canDuplicate && (
                <RowAction label={`Duplicate ${name}`} icon={<Copy />} disabled={locked || status.isDuplicating} onClick={() => actions.onDuplicate(id)} />
              )}
              <RowAction
                label={`Delete ${name}`}
                icon={<Trash2 />}
                variant="ghostDanger"
                data-part="delete"
                disabled={locked}
                onClick={() => actions.onDelete(id)}
              />
            </div>
            <div ref={menuRef} className={styles.Narrow} data-part="menu">
              <Menu actionsMoveFocus trigger={<RowAction label={`Actions for ${name}`} icon={<Ellipsis />} disabled={locked} />}>
                {firstMenuItems}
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
                <MenuItem icon={<NotebookPen />} onSelect={() => actions.onDetails(id)}>
                  Details
                </MenuItem>
                {canDuplicate && (
                  <MenuItem icon={<Copy />} disabled={status.isDuplicating} onSelect={() => actions.onDuplicate(id)}>
                    Duplicate
                  </MenuItem>
                )}
                <MenuItem icon={<Trash2 />} danger onSelect={() => actions.onDelete(id)}>
                  Delete
                </MenuItem>
              </Menu>
            </div>
          </div>
        )}
      </div>

      {status.isGone && goneMessage !== undefined && (
        <RowProblem>
          <p>{goneMessage} Your text was not saved.</p>
          {status.descriptionFailure && <p className={styles.GoneDescription}>{description}</p>}
          {goneDetails}
          <Button size="sm" variant="secondary" onClick={() => actions.onSaveAsNew(id)}>
            Save as new {kind.noun}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => kind.fields.forEach((field) => actions.onDiscard(id, field))}>
            Discard<span className={styles.SrOnly}> {name}</span>
          </Button>
        </RowProblem>
      )}
      {!status.isGone && status.textFailure && !status.uncertain && (
        <FailureActions
          id={id}
          what={partOf(textWord, text)}
          field="text"
          failure={status.textFailure}
          canRetry={validateText(text) === undefined}
          actions={actions}
        />
      )}
      {/* A pasted list is repeated or dropped as a whole, because nobody knows whether it is stored (010 research R-05) */}
      {status.uncertain?.isLast && (
        <RowProblem>
          <p>
            <strong>
              These {formatNumber(status.uncertain.count)} {kind.plural} may not be saved.
            </strong>{' '}
            {status.textFailure?.message}
          </p>
          <Button size="sm" variant="secondary" onClick={() => actions.onRetry(id, 'text')}>
            Retry all {formatNumber(status.uncertain.count)}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => actions.onDiscard(id, 'text')}>
            Discard all {formatNumber(status.uncertain.count)}
          </Button>
        </RowProblem>
      )}
      {/* The open details show their own problem */}
      {!status.isGone && status.descriptionFailure && !detailsOpen && (
        <FailureActions id={id} what={partOf('description', text)} field="description" failure={status.descriptionFailure} actions={actions} />
      )}

      {children}
    </SortableTree.Item>
  );
}
