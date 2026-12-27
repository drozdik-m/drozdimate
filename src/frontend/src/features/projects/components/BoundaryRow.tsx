import { Link as RouterLink } from '@tanstack/react-router';
import { ArrowRight, Copy, Ellipsis, MoveRight, NotebookPen, Trash2 } from 'lucide-react';
import { memo, useRef, useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button, IconButton } from '@/components/ui/Button';
import { InlineEdit } from '@/components/ui/InlineEdit';
import { Link } from '@/components/ui/Link';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { InfoTrigger, Popover } from '@/components/ui/Popover';
import { SortableTree } from '@/components/ui/SortableTree';
import { Tooltip } from '@/components/ui/Tooltip';
import type { Boundary, BoundaryType } from '../api';
import { fieldWords, uncertainRows, type BoundaryField } from '../boundaries/boundaryMessages';
import type { BoundarySource } from '../boundaries/boundarySources';
import { boundaryTypes } from '../boundaries/boundaryTypes';
import type { BoundaryStatus } from '../boundaries/pendingBoundaries';
import { shortText } from '../boundaries/shortText';
import { boundaryTextSchema, toSingleLine } from '../schemas';
import styles from './BoundaryRow.module.scss';
import { FailureActions, RowProblem, type FailureHandlers } from './FailureActions';
import { RowSaving } from './RowSaving';

/** What a row can ask for. Pass the same object every time, so rows that did not change need not render again */
export interface BoundaryRowActions extends FailureHandlers<BoundaryField> {
  /** `version` is the boundary as it was when the person started to type */
  onChangeText: (id: string, text: string, version: string) => void;
  /** An empty text was confirmed and the old one returned */
  onTextEmpty: () => void;
  onTextDraft: (boundary: Boundary, text: string | undefined, version: string) => void;
  /** The text opened or closed */
  onTextEditing: (id: string, editing: boolean) => void;
  /** What is typed in the text of a boundary that moved to another group while it was open, which makes its row anew */
  resumeText: (id: string) => { text: string; version: string } | undefined;
  /** Moves the boundary to the end of another group */
  onChangeType: (id: string, type: BoundaryType) => void;
  /** Opens or closes the details below the row */
  onDetails: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onSaveAsNew: (id: string) => void;
}

export interface BoundaryRowProps {
  boundary: Boundary;
  projectId: string;
  /** Pass the same object while the document stays the same */
  source: BoundarySource | undefined;
  status: BoundaryStatus;
  actions: BoundaryRowActions;
  /** The text is open because the page asked for it, as after a duplicate */
  textOpen?: boolean;
  /** The details are open below the row */
  detailsOpen: boolean;
  /** Below the row, such as the open details */
  children?: ReactNode;
}

const normalizeText = (text: string) => toSingleLine(text).trim();
const validateText = (text: string) => boundaryTextSchema.safeParse(text).error?.issues[0]?.message;

/**
 * One boundary: handle, text on as many lines as it needs, description, source and actions (research R-12).
 * Memoised, because one keystroke or change must not render hundreds of rows.
 */
export const BoundaryRow = memo(function BoundaryRow({
  boundary,
  projectId,
  source,
  status,
  actions,
  textOpen = false,
  detailsOpen,
  children,
}: BoundaryRowProps) {
  const { id, type, text, description } = boundary;
  const [resumed] = useState(() => actions.resumeText(id));
  const [textEditing, setTextEditing] = useState(resumed !== undefined);
  const versionAtStart = useRef(resumed?.version ?? boundary.version);
  const name = shortText(text);
  const locked = status.isNew || status.isGone;
  const goneFailure = status.textFailure ?? status.descriptionFailure;

  const changeEditing = (editing: boolean) => {
    if (editing) {
      versionAtStart.current = boundary.version;
    }
    setTextEditing(editing);
    actions.onTextEditing(id, editing);
  };

  const moves = boundaryTypes
    .filter((other) => other.type !== type)
    .map((other) => (
      <MenuItem key={other.type} icon={<ArrowRight />} onSelect={() => actions.onChangeType(id, other.type)}>
        Move to {other.heading}
      </MenuItem>
    ));

  return (
    <SortableTree.Item id={id} label={name} disabled={locked} className={styles.Item}>
      <div className={styles.Row} data-boundary={id}>
        <div className={styles.Handle} data-part="handle">
          <SortableTree.Handle />
        </div>
        <div className={styles.Text} data-part="text">
          {status.isGone ? (
            // Plain text, which can be selected and copied
            <p className={styles.GoneText}>{text}</p>
          ) : (
            <InlineEdit
              value={text}
              label={`Text of ${name}`}
              wrap
              editing={textOpen || textEditing}
              onEditingChange={changeEditing}
              startText={resumed?.text}
              normalize={normalizeText}
              validate={validateText}
              onCommit={(next) => actions.onChangeText(id, next, versionAtStart.current)}
              onEmpty={actions.onTextEmpty}
              onDraftChange={(next) => actions.onTextDraft(boundary, next, versionAtStart.current)}
              invalid={status.textFailure !== undefined}
            />
          )}
        </div>
        {/* These spaces stay reserved, so a text never breaks differently while it is being stored */}
        <span className={styles.Saving}>{status.isSaving && <RowSaving />}</span>
        <span className={styles.Info}>
          {description !== '' && !status.isGone && (
            <Popover label={`Description of ${name}`} trigger={<InfoTrigger label={`Show the description of ${name}`} />}>
              {description}
            </Popover>
          )}
        </span>
        {source && !status.isGone && <SourceLink source={source} projectId={projectId} />}

        {!status.isGone && (
          <div className={styles.Actions}>
            <div className={styles.Wide}>
              <span data-part="move">
                <Menu
                  actionsMoveFocus
                  trigger={
                    <IconButton
                      label={`Move ${name} to…`}
                      icon={<MoveRight />}
                      size="sm"
                      variant="ghost"
                      className={styles.Action}
                      disabled={locked}
                      focusableWhenDisabled
                    />
                  }
                >
                  {moves}
                </Menu>
              </span>
              <IconButton
                label={`Details of ${name}`}
                icon={<NotebookPen />}
                size="sm"
                variant="ghost"
                className={styles.Action}
                data-part="details"
                aria-expanded={detailsOpen}
                disabled={locked}
                focusableWhenDisabled
                onClick={() => actions.onDetails(id)}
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
                {moves}
                <MenuItem icon={<NotebookPen />} onSelect={() => actions.onDetails(id)}>
                  Details
                </MenuItem>
                <MenuItem icon={<Copy />} disabled={status.isDuplicating} onSelect={() => actions.onDuplicate(id)}>
                  Duplicate
                </MenuItem>
                <MenuItem icon={<Trash2 />} danger onSelect={() => actions.onDelete(id)}>
                  Delete
                </MenuItem>
              </Menu>
            </div>
          </div>
        )}
      </div>

      {status.isGone && goneFailure && (
        <RowProblem>
          <p>{goneFailure.message} Your text was not saved.</p>
          {status.descriptionFailure && <p className={styles.GoneDescription}>{description}</p>}
          <Button size="sm" variant="secondary" onClick={() => actions.onSaveAsNew(id)}>
            Save as new boundary
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              actions.onDiscard(id, 'text');
              actions.onDiscard(id, 'description');
            }}
          >
            Discard<span className={styles.SrOnly}> {name}</span>
          </Button>
        </RowProblem>
      )}
      {!status.isGone && status.textFailure && !status.uncertain && (
        <FailureActions
          id={id}
          what={fieldWords('text', text)}
          field="text"
          failure={status.textFailure}
          canRetry={validateText(text) === undefined}
          actions={actions}
        />
      )}
      {/* A pasted list is repeated or dropped as a whole, because nobody knows whether it is stored (research R-05) */}
      {status.uncertain?.isLast && (
        <RowProblem>
          <p>
            <strong>{uncertainRows(status.uncertain.count)}</strong> {status.textFailure?.message}
          </p>
          <Button size="sm" variant="secondary" onClick={() => actions.onRetry(id, 'text')}>
            Retry all {status.uncertain.count}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => actions.onDiscard(id, 'text')}>
            Discard all {status.uncertain.count}
          </Button>
        </RowProblem>
      )}
      {/* The open details show their own problem */}
      {!status.isGone && status.descriptionFailure && !detailsOpen && (
        <FailureActions id={id} what={fieldWords('description', text)} field="description" failure={status.descriptionFailure} actions={actions} />
      )}

      {children}
    </SortableTree.Item>
  );
});

/** The document a boundary comes from. A wide list cuts a long name off and shows it on hover and focus */
function SourceLink({ source, projectId }: { source: BoundarySource; projectId: string }) {
  const nameRef = useRef<HTMLSpanElement>(null);
  const { documentId, name = 'Source document' } = source;

  return (
    <div className={styles.Source} data-part="source">
      <Tooltip
        content={name}
        describe={false}
        when={() => {
          const element = nameRef.current;
          return element !== null && element.scrollWidth > element.clientWidth;
        }}
      >
        <Link
          href={`/projects/${projectId}/documents/${documentId}`}
          render={<RouterLink to="/projects/$projectId/documents/$documentId" params={{ projectId, documentId }} />}
          className={styles.SourceLink}
        >
          <span className={styles.SrOnly}>Source: </span>
          <span ref={nameRef} className={styles.SourceName}>
            {name}
          </span>
        </Link>
      </Tooltip>
      {source.outdated && (
        <Badge tone="muted" className={styles.Outdated}>
          Outdated
        </Badge>
      )}
    </div>
  );
}
