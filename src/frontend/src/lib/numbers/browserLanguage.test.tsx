import { expect, it, vi } from 'vitest';
import { openTestProject, textOfPage } from '@/test/openTestProject';

// A browser set to Czech: it says so, and every format that names no language is Czech. In place before the app is loaded
vi.hoisted(() => {
  vi.stubGlobal('navigator', new Proxy(navigator, { get: (target, key) => (key === 'language' ? 'cs-CZ' : key === 'languages' ? ['cs-CZ'] : Reflect.get(target, key, target)) }));
  const { NumberFormat } = Intl;
  vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (locales = 'cs-CZ', options) {
    return new NumberFormat(locales, options);
  });
});

it.each([
  ['summary', '2,529.0', '1,346.25'],
  ['work-items', '2,529.0 MH', '209.3 MH'],
  ['risks', '404.6 MH', '101.2 MH'],
])('an English page keeps English numbers in a Czech browser: %s', async (page, ...numbers) => {
  expect(navigator.language).toBe('cs-CZ');
  expect(new Intl.NumberFormat().format(0.5)).toBe('0,5');

  await openTestProject(page);
  for (const number of numbers) {
    expect(textOfPage()).toContain(number);
  }
  expect(textOfPage()).not.toMatch(/\d \d{3}|\d,\d(?!\d\d)/);
  // A whole page takes a while when other tests run beside it
}, 20_000);
