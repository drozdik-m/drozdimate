import { z } from 'zod';
import { descriptionMaxLength, nameMaxLength } from './limits';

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
