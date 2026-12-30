import type { BoundaryType } from '../api';

interface BoundaryTypeTexts {
  type: BoundaryType;
  /** The heading of its group */
  heading: string;
  /** What belongs to the group (FR-011) */
  explanation: string;
  /** One boundary of this type within a sentence, such as "Add constraint" */
  noun: string;
}

/** The address of the assumptions in Boundaries, for the to-dos of the Summary */
export const assumptionsHash = 'assumptions';

/** All types in the order of their groups */
export const boundaryTypes: readonly BoundaryTypeTexts[] = [
  {
    type: 'constraint',
    heading: 'Constraints',
    explanation: 'What we must respect, because it is given or the client asks for it.',
    noun: 'constraint',
  },
  {
    type: 'assumption',
    heading: 'Assumptions',
    explanation: 'What we believe but nobody has confirmed. The estimate relies on it.',
    noun: 'assumption',
  },
  { type: 'exclusion', heading: 'Exclusions', explanation: 'What we will not do.', noun: 'exclusion' },
];

const textsByType = new Map(boundaryTypes.map((texts) => [texts.type, texts]));

export function textsOf(type: BoundaryType): BoundaryTypeTexts {
  const texts = textsByType.get(type);
  if (!texts) {
    throw new Error(`Unknown type of boundary: ${type}`);
  }
  return texts;
}
