import type { ChangeFailure, RowStatus } from '../changes/pendingChange';

/** A variant as its card shows it */
export interface VariantItem {
  id: string;
  name: string;
  /** The modules it contains, in no certain order */
  moduleIds: readonly string[];
  version: string;
}

/** How a card stands apart from a stored variant */
export type VariantStatus = RowStatus & {
  /** A copy of it is being made */
  isDuplicating?: boolean;
  /** Why the typed name is not stored */
  nameFailure?: ChangeFailure;
};
