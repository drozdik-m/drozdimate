import type { ExportText } from './blocks';

/** For the report, where React keeps typed text from changing anything around it */
export const plainText = (text: ExportText): string => {
  if (typeof text === 'string') {
    return text;
  }
  return 'typed' in text ? text.typed : text.map(plainText).join('');
};
