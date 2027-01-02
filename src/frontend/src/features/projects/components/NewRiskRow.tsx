import { maxRisks, riskTextMaxLength } from '../limits';
import { riskTextSchema } from '../schemas';
import { NewTextRow, type NewTextRowHandlers } from './NewTextRow';

export interface NewRiskRowProps extends NewTextRowHandlers {
  /** The risks the project has */
  count: number;
}

const limits = { maxCount: maxRisks, maxLength: riskTextMaxLength };

/** The input for new risks at the end of the list. The placeholder shows how to say what a risk is */
export function NewRiskRow({ count, ...props }: NewRiskRowProps) {
  return (
    <NewTextRow
      {...props}
      label="New risk"
      placeholder="Because of …, … may happen, which means …"
      schema={riskTextSchema}
      pasting={{ plural: 'risks', limits, count }}
    />
  );
}
