import type { DeletedRisk, Risk } from '../api';
import type { TextField, TextListRules, TextListTypes, TextStatus } from '../textList/pendingTexts';
import { oneGroup } from '../textList/textList';

/** What a person can type for a risk, each stored and refused on its own */
export type RiskField = TextField | 'impactMh' | 'responseNote';

export interface RiskListTypes extends TextListTypes {
  item: Risk;
  group: undefined;
  field: RiskField;
  own: never;
  copy: DeletedRisk;
}

export type RiskStatus = TextStatus<RiskField>;

export const riskRules: TextListRules<RiskListTypes> = {
  grouping: oneGroup<Risk>(),
  create: (id, text) => ({
    id,
    text,
    description: '',
    rating: null,
    impactMh: null,
    response: null,
    responseNote: '',
    workItemId: null,
    boundaryId: null,
    version: '',
    moduleId: null,
    moduleVersion: '',
  }),
  // This list has only the operations every list has
  applyOwn: (risks) => risks,
};
