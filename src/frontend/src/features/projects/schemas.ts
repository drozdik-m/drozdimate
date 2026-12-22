import { z } from 'zod';
import {
  areaDescriptionMaxLength,
  areaNameMaxLength,
  areaShareMax,
  areaShareMin,
  descriptionMaxLength,
  nameMaxLength,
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
  .refine(atMost(nameMaxLength), `A project name cannot be longer than ${nameMaxLength} characters.`);

/** A project description: any text up to the limit, empty allowed */
export const projectDescriptionSchema = z
  .string()
  .refine(atMost(descriptionMaxLength), `A project description cannot be longer than ${descriptionMaxLength} characters.`);

/** The name form (create and rename) */
export const projectNameFormSchema = z.object({ name: projectNameSchema });

/** The description form */
export const projectDescriptionFormSchema = z.object({ description: projectDescriptionSchema });

/** The message for an empty share field; an empty field is not 0 */
export const areaShareRequiredMessage = `Enter a share from ${areaShareMin} to ${areaShareMax}.`;

/** The message for a share that is not a whole number from 0 to 100, as the server words it */
export const areaShareRangeMessage = `An area share must be a whole number from ${areaShareMin} to ${areaShareMax}.`;

/**
 * One area row. `otherNames` are the names of the other rows: a name used by one of them is refused here,
 * ignoring letter case, for quick feedback. The server also ignores character width and has the last word.
 */
export const projectAreaFormSchema = (otherNames: readonly string[]) => {
  const taken = new Set(otherNames.map((name) => name.trim().toLocaleLowerCase()));

  return z.object({
    name: z
      .string()
      .trim()
      .min(1, 'An area name cannot be empty.')
      .refine(atMost(areaNameMaxLength), `An area name cannot be longer than ${areaNameMaxLength} characters.`)
      .refine((name) => !taken.has(name.toLocaleLowerCase()), 'Another area of this project already has this name.'),
    description: z
      .string()
      .refine(atMost(areaDescriptionMaxLength), `An area description cannot be longer than ${areaDescriptionMaxLength} characters.`),
    targetWorkloadShare: z
      .number()
      .nullable()
      .refine((share) => share !== null, areaShareRequiredMessage)
      .refine((share) => share === null || (Number.isInteger(share) && share >= areaShareMin && share <= areaShareMax), areaShareRangeMessage),
  });
};

/** The values of one area row as the form holds them; the share is `null` while the field is empty */
export type ProjectAreaFormValues = z.input<ReturnType<typeof projectAreaFormSchema>>;
