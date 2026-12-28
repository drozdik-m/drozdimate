import { Link as RouterLink } from '@tanstack/react-router';
import { ArrowRight, MoveRight } from 'lucide-react';
import { memo, useRef, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Link } from '@/components/ui/Link';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { Tooltip } from '@/components/ui/Tooltip';
import type { Boundary, BoundaryType } from '../api';
import type { BoundarySource } from '../boundaries/boundarySources';
import { boundaryTypes } from '../boundaries/boundaryTypes';
import type { BoundaryStatus } from '../boundaries/pendingBoundaries';
import { boundaryTextSchema } from '../schemas';
import type { TextField } from '../textList/pendingTexts';
import { shortText } from '../textList/shortText';
import styles from './BoundaryRow.module.scss';
import { RowAction, TextRow, type TextRowActions, type TextRowKind } from './TextRow';

/** What a row can ask for. Pass the same object every time, so rows that did not change need not render again */
export interface BoundaryRowActions extends TextRowActions<Boundary> {
  /** Moves the boundary to the end of another group */
  onChangeType: (id: string, type: BoundaryType) => void;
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

const kind: TextRowKind<TextField> = { noun: 'boundary', plural: 'boundaries', schema: boundaryTextSchema, fields: ['text', 'description'] };

/** One boundary, with its source and the moves to the other groups */
export const BoundaryRow = memo(function BoundaryRow({ boundary, projectId, source, ...row }: BoundaryRowProps) {
  const { id, type, text } = boundary;
  const { status, actions } = row;

  const moves = boundaryTypes
    .filter((other) => other.type !== type)
    .map((other) => (
      <MenuItem key={other.type} icon={<ArrowRight />} onSelect={() => actions.onChangeType(id, other.type)}>
        Move to {other.heading}
      </MenuItem>
    ));

  return (
    <TextRow
      {...row}
      item={boundary}
      kind={kind}
      className={styles.Row}
      columns={source && <SourceLink source={source} projectId={projectId} />}
      firstAction={
        <span data-part="move">
          <Menu
            actionsMoveFocus
            trigger={<RowAction label={`Move ${shortText(text)} to…`} icon={<MoveRight />} disabled={status.isNew || status.isGone} />}
          >
            {moves}
          </Menu>
        </span>
      }
      firstMenuItems={moves}
    />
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
