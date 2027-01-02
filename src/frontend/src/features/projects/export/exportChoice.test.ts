import { describe, expect, it } from 'vitest';
import { canBeTicked, changeTick, choosePreset, firstChoice, offeredTicks } from './exportChoice';
import { allExportParts, exportGroups, exportGroupsWithVariants, presetParts } from './exportParts';

describe('the choice', () => {
  it('starts with Client', () => {
    expect(firstChoice).toEqual({ preset: 'client', ticks: presetParts.client });
  });

  it.each(['developer', 'client'] as const)('ticks exactly the parts of %s', (preset) => {
    const own = changeTick(firstChoice, 'documents', true);

    expect(choosePreset(own, preset)).toEqual({ preset, ticks: presetParts[preset], ownTicks: own.ticks });
  });

  it('keeps the ticks for Custom while the member has none of their own', () => {
    expect(choosePreset(choosePreset(firstChoice, 'developer'), 'custom')).toEqual({ preset: 'custom', ticks: presetParts.developer });
  });

  it('brings back own ticks', () => {
    const own = changeTick(firstChoice, 'documents', true);
    const back = choosePreset(choosePreset(choosePreset(own, 'client'), 'developer'), 'custom');

    expect(back).toEqual(own);
    expect([...back.ticks].sort()).toEqual(['boundaries', 'documents', 'final-numbers', 'left-out-modules']);
  });
});

describe('a changed tick', () => {
  it('chooses Custom, also when the ticks equal those of a preset again', () => {
    const added = changeTick(firstChoice, 'documents', true);
    const removed = changeTick(added, 'documents', false);

    expect(added.preset).toBe('custom');
    expect(removed).toEqual({ preset: 'custom', ticks: presetParts.client, ownTicks: presetParts.client });
  });

  it('starts from the preset that is chosen', () => {
    const { ticks, ownTicks } = changeTick(choosePreset(firstChoice, 'developer'), 'documents', false);

    expect(ticks.size).toBe(14);
    expect(ownTicks).toEqual(ticks);
  });

  it.each(allExportParts.filter(({ detailOf }) => detailOf !== undefined))('of a part takes its detail $id with it, but does not bring it back', ({ id, detailOf }) => {
    const all = choosePreset(firstChoice, 'developer');
    const without = changeTick(all, detailOf!, false);
    const again = changeTick(without, detailOf!, true);

    expect(without.ticks.has(id)).toBe(false);
    expect(canBeTicked(without.ticks, id)).toBe(false);
    expect(again.ticks.has(detailOf!)).toBe(true);
    expect(again.ticks.has(id)).toBe(false);
    expect(canBeTicked(again.ticks, id)).toBe(true);
  });

  it('does nothing for a detail whose part is not ticked', () => {
    expect(changeTick(firstChoice, 'work-item-details', true)).toBe(firstChoice);
  });

  it('changes neither the preset nor the former choice', () => {
    changeTick(firstChoice, 'final-numbers', false);

    expect(presetParts.client.has('final-numbers')).toBe(true);
  });
});

describe('the ticks that are offered', () => {
  it('have the modules that are left out only in a project with a variant', () => {
    expect([...offeredTicks(firstChoice.ticks, exportGroups)]).toEqual(['final-numbers', 'boundaries']);
    expect([...offeredTicks(firstChoice.ticks, exportGroupsWithVariants)]).toEqual(['final-numbers', 'boundaries', 'left-out-modules']);
  });
});
