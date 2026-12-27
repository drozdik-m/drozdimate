import { describe, expect, it } from 'vitest';
import { originParts } from './originParts';

const addressesOf = (origin: string) =>
  originParts(origin)
    .filter((part) => part.kind === 'address')
    .map((part) => part.text);

describe('originParts', () => {
  it('keeps a text without an address in one piece', () => {
    expect(originParts('Tender documents, part A')).toEqual([{ kind: 'text', text: 'Tender documents, part A' }]);
  });

  it('has no parts for an empty origin', () => {
    expect(originParts('')).toEqual([]);
  });

  it('splits text and addresses', () => {
    expect(originParts('See https://example.com/a.docx and http://intranet:8080/b?c=1#d for more')).toEqual([
      { kind: 'text', text: 'See ' },
      { kind: 'address', text: 'https://example.com/a.docx' },
      { kind: 'text', text: ' and ' },
      { kind: 'address', text: 'http://intranet:8080/b?c=1#d' },
      { kind: 'text', text: ' for more' },
    ]);
  });

  it.each([
    ['https://example.com/a.docx, sent by customer care', 'https://example.com/a.docx'],
    ['Sent as https://example.com/a.', 'https://example.com/a'],
    ['Is it https://example.com/a?', 'https://example.com/a'],
    ['(https://example.com/a)', 'https://example.com/a'],
    ['(see https://example.com/a).', 'https://example.com/a'],
    ['"https://example.com/a"', 'https://example.com/a'],
    ['„https://example.com/a”', 'https://example.com/a'],
    ['<https://example.com/a>', 'https://example.com/a'],
  ])('leaves the closing punctuation of %j to the text', (origin, address) => {
    expect(addressesOf(origin)).toEqual([address]);
    expect(originParts(origin).map((part) => part.text).join('')).toBe(origin);
  });

  it.each(['https://example.com/wiki/Water_(utility)', 'https://example.com/a?b=[1]', 'https://example.com/folder/', 'HTTPS://EXAMPLE.COM/A'])(
    'takes the whole address %s',
    (address) => {
      expect(addressesOf(address)).toEqual([address]);
    },
  );

  it.each(['javascript:alert(1)', 'ftp://example.com/a', 'file:///C:/a.docx', 'www.example.com', 'https://', 'mailto:a@example.com'])(
    'leaves %s as text',
    (origin) => {
      expect(originParts(origin)).toEqual([{ kind: 'text', text: origin }]);
    },
  );
});
