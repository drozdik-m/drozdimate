import { describe, expect, it, vi } from 'vitest';
import { openTestProject, textOfPage } from '@/test/openTestProject';

// The one place that names the language. Nothing else changes, so the pages prove that no number has a format of its own (SC-002)
vi.mock('./numberLocale', () => ({ numberLocale: 'cs' }));

/** What the format leaves as it is: texts that a person typed, and the estimates in cells that turn into input fields */
const unchanged = ['about 1,900 people', 'WCAG 2.2', '2.25'];

const pages: [page: string, numbers: string[]][] = [
  ['summary', ['2 529,0', '2 179 to 2 879 MH at 80 %', '3 034,9', '404,6', '4 495,2', '1 346,25', '4 868', '20,4 / 8 %', '16,0 % of the estimate', '+404,6', '+1 460,4', '11,1 %', 'Major 252,9 MH', '177,0']],
  ['work-items', ['2 529,0 MH', '2 179 to 2 879 MH', '209,3 MH', '30,7', 'expected 13,3 man-hours', '14 of 100 not estimated']],
  ['risks', ['404,6 MH', '101,2 MH']],
  ['boundaries', []],
  ['variants', ['2 102,4 MH', '2 390,4 MH', '2 472 to 3 265 MH', '361,1']],
  ['settings/general', ['Up to 100 characters']],
  ['settings/warranty', ['The default is 20 %']],
];

// Whole pages take a while when other tests run beside them
const timeout = 20_000;

describe('the number format of Czech', () => {
  it.each(pages)('reaches every number of %s', async (page, numbers) => {
    await openTestProject(page);
    const text = textOfPage();
    for (const number of numbers) {
      expect(text).toContain(number);
    }

    const others = unchanged.reduce((rest, own) => rest.split(own).join(''), text);
    expect(others.match(/.{0,20}\d(?:\.\d|,\d{3}(?!\d)).{0,20}/g)).toBeNull();
  }, timeout);

  it('leaves typed texts, input fields and fixed examples as they are', async () => {
    const { unmount } = await openTestProject('boundaries');
    expect(textOfPage()).toContain('WCAG 2.2, level AA');
    unmount();

    await openTestProject('settings/estimation');
    expect(document.querySelector<HTMLInputElement>('input[name="correlation"], input[inputmode="decimal"]')?.value).toBe('0.2');
    expect(textOfPage()).toContain('0.83 MH');
  }, timeout);
});
