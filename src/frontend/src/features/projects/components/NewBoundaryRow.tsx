import type { BoundaryType } from '../api';
import { textsOf } from '../boundaries/boundaryTypes';
import { boundaryTextMaxLength, maxBoundaries } from '../limits';
import { boundaryTextSchema } from '../schemas';
import { NewTextRow, type NewTextRowHandlers } from './NewTextRow';

export interface NewBoundaryRowProps extends NewTextRowHandlers {
  type: BoundaryType;
  /** The boundaries the project has in all groups */
  count: number;
}

const limits = { maxCount: maxBoundaries, maxLength: boundaryTextMaxLength };

/** The input for new boundaries at the end of a group */
export function NewBoundaryRow({ type, count, ...props }: NewBoundaryRowProps) {
  const { noun } = textsOf(type);
  return (
    <NewTextRow
      {...props}
      label={`New ${noun}`}
      placeholder={`Text of the ${noun}`}
      schema={boundaryTextSchema}
      pasting={{ plural: 'boundaries', limits, count }}
    />
  );
}
