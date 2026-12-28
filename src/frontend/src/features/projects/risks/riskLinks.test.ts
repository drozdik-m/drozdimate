import { describe, expect, it } from 'vitest';
import { boundary } from '@/test/boundariesServer';
import { risk } from '@/test/risksServer';
import { workItem } from '@/test/workItemsServer';
import { boundaryOptions, countLinkedRisks, workItemOptions } from './riskLinks';

const integrations = { id: 'a1', name: 'Integrations' };
const migration = { id: 'a2', name: 'Data migration' };
const gateway = workItem('Payment gateway', integrations.id);
const callbacks = workItem('Callbacks', integrations.id, gateway.id);
const repeat = workItem('Repeat', integrations.id, callbacks.id);
const billing = workItem('Billing', integrations.id);
const cleanup = workItem('Clean up', migration.id);
// As the server answers: ordered by position, not by the tree
const items = [cleanup, gateway, callbacks, repeat, billing];

const same = (key: string) => key;

describe('workItemOptions', () => {
  it('follows the order of the tree and says where each item is', () => {
    expect(workItemOptions(items, [integrations, migration], same).map(({ label, context }) => [label, context])).toEqual([
      ['Payment gateway', 'Integrations'],
      ['Callbacks', 'Integrations › Payment gateway'],
      ['Repeat', 'Integrations › Payment gateway › Callbacks'],
      ['Billing', 'Integrations'],
      ['Clean up', 'Data migration'],
    ]);
  });

  it('offers only stored items, by their ids', () => {
    const idOf = (key: string) => (key === gateway.id ? undefined : `server-${key}`);
    const options = workItemOptions(items, [integrations], idOf);
    expect(options.map(({ label }) => label)).toEqual(['Callbacks', 'Repeat', 'Billing']);
    // The name of the parent still tells where it is
    expect(options[0]).toEqual({ value: `server-${callbacks.id}`, label: 'Callbacks', context: 'Integrations › Payment gateway' });
  });
});

describe('boundaryOptions', () => {
  it('groups by type and shortens long texts', () => {
    const boundaries = [
      boundary('exclusion', 'No native app'),
      boundary('constraint', `Data stays in the European Union ${'and nowhere else '.repeat(5)}`),
      boundary('assumption', 'The gateway stays'),
    ];
    expect(boundaryOptions(boundaries, same).map(({ label, group }) => [label, group])).toEqual([
      ['Data stays in the European Union and nowhere else and…', 'Constraints'],
      ['The gateway stays', 'Assumptions'],
      ['No native app', 'Exclusions'],
    ]);
    expect(boundaryOptions(boundaries, () => undefined)).toEqual([]);
  });
});

describe('countLinkedRisks', () => {
  it('counts the risks of items on every level of the area, each once', () => {
    const risks = [
      risk('1', { workItemId: gateway.id }),
      risk('2', { workItemId: repeat.id }),
      risk('3', { workItemId: repeat.id, boundaryId: 'b1' }),
      risk('4', { workItemId: 'unknown' }),
      risk('5', { boundaryId: 'b1' }),
      risk('6'),
    ];
    expect(countLinkedRisks(risks, items, integrations.id)).toBe(3);
    expect(countLinkedRisks(risks, items, migration.id)).toBe(0);
  });
});
