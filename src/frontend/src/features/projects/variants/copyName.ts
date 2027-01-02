import { plainNumber } from '@/lib/numbers';
import { variantNameMaxLength } from '../limits';

const numberedName = /^(.+) \((\d{1,4})\)$/;

/** Shortens a name so that a number fits after it, without cutting an emoji in half */
function shorten(name: string, maxLength: number): string {
  if (name.length <= maxLength) {
    return name;
  }
  const last = name.charCodeAt(maxLength - 1);
  const isHalf = last >= 0xd800 && last <= 0xdbff;
  return name.slice(0, isHalf ? maxLength - 1 : maxLength).trimEnd();
}

/**
 * The name of a copy: "Basic user" becomes "Basic user (2)", or the next free number (018 research R-21).
 * `VariantPlan` in the domain has the same rule, and the tests of both sides have the same cases.
 */
export function copyName(name: string, names: readonly string[]): string {
  const taken = new Set(names.map((other) => other.toLowerCase()));
  const match = numberedName.exec(name);
  const start = match?.[1] ?? name;
  for (let number = match ? Number(match[2]) + 1 : 2; ; number++) {
    const suffix = ` (${plainNumber(number)})`;
    const copy = shorten(start, variantNameMaxLength - suffix.length) + suffix;
    if (!taken.has(copy.toLowerCase())) {
      return copy;
    }
  }
}
