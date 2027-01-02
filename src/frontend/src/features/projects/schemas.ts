import { z } from 'zod';
import { joinLines } from '@/lib/lines';
import { formatNumber, parseDecimal, separatorsMessage } from '@/lib/numbers';
import {
  areaDescriptionMaxLength,
  areaNameMaxLength,
  areaShareMax,
  areaShareMin,
  boundaryDescriptionMaxLength,
  boundaryTextMaxLength,
  correlationMax,
  correlationMaxDecimals,
  correlationMin,
  documentContentMaxLength,
  documentNameMaxLength,
  documentOriginMaxLength,
  documentShortDescriptionMaxLength,
  moduleDescriptionMaxLength,
  moduleNameMaxLength,
  nameMaxLength,
  rangeConfidences,
  riskDescriptionMaxLength,
  riskImpactMhMax,
  riskImpactMhMaxDecimals,
  riskResponseNoteMaxLength,
  riskTextMaxLength,
  spreadDivisorMax,
  spreadDivisorMaxDecimals,
  spreadDivisorMin,
  variantNameMaxLength,
  warrantyMax,
  warrantyMin,
  workItemDescriptionMaxLength,
  workItemNameMaxLength,
} from './limits';

// Client checks for quick feedback only; the server is authoritative and sends the same messages.
// Lengths use `string.length` (UTF-16 code units) like the server; Zod's own `max` counts code points,
// so an emoji would count once here and twice there.

const atMost = (max: number) => (value: string) => value.length <= max;

/** A project name: checked after trimming, as the server trims it */
export const projectNameSchema = z
  .string()
  .trim()
  .min(1, 'A project name cannot be empty.')
  .refine(atMost(nameMaxLength), `A project name cannot be longer than ${formatNumber(nameMaxLength)} characters.`);

/** The name form (create and rename) */
export const projectNameFormSchema = z.object({ name: projectNameSchema });

/** The message for an empty share field; an empty field is not 0 */
export const areaShareRequiredMessage = `Enter a share from ${formatNumber(areaShareMin)} to ${formatNumber(areaShareMax)}.`;

/** The message for a share that is not a whole number from 0 to 100, as the server words it */
export const areaShareRangeMessage = `An area share must be a whole number from ${formatNumber(areaShareMin)} to ${formatNumber(areaShareMax)}.`;

/**
 * A number typed with a comma or a point: typed text in, number out. Nothing is rounded: whatever breaks a limit is refused.
 * Thousands separators get a message of their own, but only on a number that would be accepted without them.
 */
const typedNumber = (min: number, max: number, maxDecimals: number, message: string, emptyMessage = message) =>
  z.string().transform((text, context) => {
    const parsed = parseDecimal(text, maxDecimals);
    const isInside = 'value' in parsed && parsed.value >= min && parsed.value <= max;
    if (isInside && !('problem' in parsed)) {
      return parsed.value;
    }
    const isEmpty = 'problem' in parsed && parsed.problem === 'empty';
    context.addIssue({ code: 'custom', message: isInside ? separatorsMessage(parsed.value) : isEmpty ? emptyMessage : message });
    return z.NEVER;
  });

/** Tells names that differ from all others, ignoring letter case. The server also ignores character width and has the last word */
const differsFrom = (otherNames: readonly string[]) => {
  const taken = new Set(otherNames.map((name) => name.trim().toLocaleLowerCase()));
  return (name: string) => !taken.has(name.toLocaleLowerCase());
};

/** One area row. `otherNames` are the names of the other rows: a name used by one of them is refused here, for quick feedback */
export const projectAreaFormSchema = (otherNames: readonly string[]) => {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, 'An area name cannot be empty.')
      .refine(atMost(areaNameMaxLength), `An area name cannot be longer than ${formatNumber(areaNameMaxLength)} characters.`)
      .refine(differsFrom(otherNames), 'Another area of this project already has this name.'),
    description: z
      .string()
      .refine(atMost(areaDescriptionMaxLength), `An area description cannot be longer than ${formatNumber(areaDescriptionMaxLength)} characters.`),
    targetWorkloadShare: typedNumber(areaShareMin, areaShareMax, 0, areaShareRangeMessage, areaShareRequiredMessage),
  });
};

/** The values of one area row as the form holds them; the share is the text as typed */
export type ProjectAreaFormValues = z.input<ReturnType<typeof projectAreaFormSchema>>;

/** One document. `otherNames` are the names of the project's other documents: a name used by one of them is refused here, for quick feedback */
export const projectDocumentFormSchema = (otherNames: readonly string[]) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, 'A document name cannot be empty.')
      .refine(atMost(documentNameMaxLength), `A document name cannot be longer than ${formatNumber(documentNameMaxLength)} characters.`)
      .refine(differsFrom(otherNames), 'Another document of this project already has this name.'),
    shortDescription: z
      .string()
      .refine(
        atMost(documentShortDescriptionMaxLength),
        `A short description cannot be longer than ${formatNumber(documentShortDescriptionMaxLength)} characters.`,
      ),
    origin: z
      .string()
      .trim()
      .refine(atMost(documentOriginMaxLength), `An origin cannot be longer than ${formatNumber(documentOriginMaxLength)} characters.`),
    content: z
      .string()
      .refine(atMost(documentContentMaxLength), `The content of a document cannot be longer than ${formatNumber(documentContentMaxLength)} characters.`),
  });

/** The four texts of a document as the form holds them */
export type ProjectDocumentFormValues = z.input<ReturnType<typeof projectDocumentFormSchema>>;

/** A name on one line: line breaks, as in pasted text, become spaces */
export const toSingleLine = (text: string) => text.replace(/\r\n|[\n\r\f\u0085\u2028\u2029]/g, ' ');

/** A work item name: checked on one line and after trimming, as the server stores it. Names need not be unique */
export const workItemNameSchema = z
  .string()
  .transform((name) => toSingleLine(name).trim())
  .refine((name) => name.length > 0, 'A work item name cannot be empty.')
  .refine(atMost(workItemNameMaxLength), {
    error: ({ input }) => {
      const over = String(input).length - workItemNameMaxLength;
      return `A work item name cannot be longer than ${formatNumber(workItemNameMaxLength)} characters. This one is ${formatNumber(over)} too long.`;
    },
  });

/** The description form of a work item: any text up to the limit, empty allowed */
export const workItemDescriptionFormSchema = z.object({
  description: z
    .string()
    .refine(atMost(workItemDescriptionMaxLength), `A work item description cannot be longer than ${formatNumber(workItemDescriptionMaxLength)} characters.`),
});

/** The text of an entry of a list: checked on one line and after trimming, as the server stores it. Texts need not be unique */
const listTextSchema = (noun: string, maxLength: number) =>
  z
    .string()
    .transform((text) => joinLines(text).trim())
    .refine((text) => text.length > 0, `The text of a ${noun} cannot be empty.`)
    .refine(atMost(maxLength), {
      error: ({ input }) => {
        const over = String(input).length - maxLength;
        return `${formatNumber(over)} ${over === 1 ? 'character' : 'characters'} too long. A ${noun} can have at most ${formatNumber(maxLength)}.`;
      },
    });

/** The text of a boundary */
export const boundaryTextSchema = listTextSchema('boundary', boundaryTextMaxLength);

/** The description form of a boundary: any text up to the limit, empty allowed */
export const boundaryDescriptionFormSchema = z.object({
  description: z
    .string()
    .refine(atMost(boundaryDescriptionMaxLength), `The description of a boundary cannot be longer than ${formatNumber(boundaryDescriptionMaxLength)} characters.`),
});

/** The text of a risk */
export const riskTextSchema = listTextSchema('risk', riskTextMaxLength);

/** The description form of a risk: any text up to the limit, empty allowed */
export const riskDescriptionFormSchema = z.object({
  description: z.string().refine(atMost(riskDescriptionMaxLength), `The description of a risk cannot be longer than ${formatNumber(riskDescriptionMaxLength)} characters.`),
});

/** The form of the note about a response, in the field of `DescriptionEditor`: any text up to the limit, empty allowed */
export const riskResponseNoteFormSchema = z.object({
  description: z
    .string()
    .refine(atMost(riskResponseNoteMaxLength), `The note about a response cannot be longer than ${formatNumber(riskResponseNoteMaxLength)} characters.`),
});

/** The message for a known impact outside its limits or no number, as the server words it */
export const riskImpactMhRangeMessage = `The impact of a risk must be from 0 to ${formatNumber(riskImpactMhMax)} man-hours.`;

/** The message for a known impact that is too precise, as the server words it */
export const riskImpactMhPrecisionMessage = `The impact of a risk can have at most ${formatNumber(riskImpactMhMaxDecimals)} decimal places.`;

/** The known impact of a risk: typed text in, number out, `null` for an empty field. Nothing is rounded */
export const riskImpactMhSchema = z.string().transform((text, context) => {
  const parsed = parseDecimal(text, riskImpactMhMaxDecimals);
  const isInside = 'value' in parsed && parsed.value <= riskImpactMhMax;
  if (isInside && !('problem' in parsed)) {
    return parsed.value;
  }
  if ('problem' in parsed && parsed.problem === 'empty') {
    return null;
  }
  const isTooPrecise = 'problem' in parsed && parsed.problem === 'tooManyDecimals';
  context.addIssue({ code: 'custom', message: isInside ? separatorsMessage(parsed.value) : isTooPrecise ? riskImpactMhPrecisionMessage : riskImpactMhRangeMessage });
  return z.NEVER;
});

/** A name on one line, checked after trimming, that no other entry of the same list has. `otherNames` are the names of the others */
const listNameSchema = (noun: string, maxLength: number, otherNames: readonly string[]) =>
  z
    .string()
    .transform((name) => joinLines(name).trim())
    .refine((name) => name.length > 0, `The name of a ${noun} cannot be empty.`)
    .refine(atMost(maxLength), `The name of a ${noun} cannot be longer than ${formatNumber(maxLength)} characters.`)
    .refine(differsFrom(otherNames), { error: ({ input }) => `Another ${noun} of this project is already called “${String(input)}”.` });

/** The name of a module */
export const moduleNameSchema = (otherNames: readonly string[]) => listNameSchema('module', moduleNameMaxLength, otherNames);

/** The description form of a module: any text up to the limit, empty allowed */
export const moduleDescriptionFormSchema = z.object({
  description: z
    .string()
    .refine(atMost(moduleDescriptionMaxLength), `The description of a module cannot be longer than ${formatNumber(moduleDescriptionMaxLength)} characters.`),
});

/** The name of a variant */
export const variantNameSchema = (otherNames: readonly string[]) => listNameSchema('variant', variantNameMaxLength, otherNames);

/** The message for a correlation outside its limits, too precise or no number, as the server words it */
export const correlationMessage = `The correlation must be from ${formatNumber(correlationMin)} to ${formatNumber(correlationMax)}, with at most ${formatNumber(correlationMaxDecimals)} decimal places.`;

/** The message for a spread divisor outside its limits, too precise or no number, as the server words it */
export const spreadDivisorMessage = `The spread divisor must be from ${formatNumber(spreadDivisorMin)} to ${formatNumber(spreadDivisorMax)}, with at most ${formatNumber(spreadDivisorMaxDecimals)} decimal place.`;

/** The estimation settings: typed texts in, numbers out */
export const estimationSettingsFormSchema = z.object({
  correlation: typedNumber(correlationMin, correlationMax, correlationMaxDecimals, correlationMessage),
  spreadDivisor: typedNumber(spreadDivisorMin, spreadDivisorMax, spreadDivisorMaxDecimals, spreadDivisorMessage),
  rangeConfidence: z.number().refine((value) => rangeConfidences.some((allowed) => allowed === value), 'The range confidence must be 50, 80, 90 or 95 %.'),
});

/** The estimation settings as the form holds them */
export type EstimationSettingsFormValues = z.input<typeof estimationSettingsFormSchema>;

/** The message for a warranty that is missing, outside its limits or not a whole number, as the server words it */
export const warrantyMessage = `The warranty must be a whole number from ${formatNumber(warrantyMin)} to ${formatNumber(warrantyMax)}.`;

/** The warranty: typed text in, number out */
export const warrantyFormSchema = z.object({ warranty: typedNumber(warrantyMin, warrantyMax, 0, warrantyMessage) });

/** The warranty as the form holds it */
export type WarrantyFormValues = z.input<typeof warrantyFormSchema>;
