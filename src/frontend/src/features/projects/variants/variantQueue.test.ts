import { beforeEach, describe, expect, it, vi } from 'vitest';
import { currentUser, server } from '@/test/msw';
import { queueList } from '@/test/queueList';
import { module, variant, variantsServer } from '@/test/variantsServer';
import { toVariants } from '../api';
import type { QueueNotice } from '../changes/changeQueue';
import type { ModuleItem } from './moduleItem';
import type { VariantItem } from './variantItem';
import { VariantQueue } from './variantQueue';

const projectId = '0193f0b6-0000-7000-8000-000000000001';

/** A queue on a fake server, with its list in a query cache. The shared behavior is tested with the boundaries */
function start(modules: readonly ModuleItem[], initial: readonly VariantItem[]) {
  const fake = variantsServer(modules, undefined, initial);
  server.use(currentUser(), ...fake.handlers);
  const list = queueList(`${projectId}/variants`, initial, toVariants);
  const notices: QueueNotice[] = [];
  const reload = vi.fn();
  const queue = new VariantQueue({
    projectId,
    ...list.access,
    notify: (notice) => notices.push(notice),
    delays: [0, 0],
  });
  queue.modules = { nameOf: () => undefined, reload };
  const nameOf = (id: string) => modules.find((module) => module.id === id)?.text ?? '?';
  return {
    fake,
    queue,
    notices,
    reload,
    screen: () => queue.view().items.map(({ name, moduleIds }) => `${name}: ${moduleIds.map(nameOf).sort().join(', ')}`),
    status: (key: string) => queue.view().statuses.get(key),
    idle: () => list.idle(queue),
    lastNotice: () => notices[notices.length - 1],
  };
}

describe('VariantQueue', () => {
  let signIn: ModuleItem;
  let picture: ModuleItem;
  let modules: ModuleItem[];
  let basic: VariantItem;
  let full: VariantItem;
  beforeEach(() => {
    signIn = module('Sign-in');
    picture = module('Picture');
    modules = [signIn, picture];
    basic = variant('Basic', [signIn]);
    full = variant('Full', [signIn, picture]);
  });
  const sample = () => start(modules, [basic, full]);

  it('adds a variant at once, whose modules can be chosen before it is stored', async () => {
    const app = sample();
    const key = app.queue.add('Small');
    app.queue.include(key, picture.id, true);
    expect(app.screen()).toEqual(['Basic: Sign-in', 'Full: Picture, Sign-in', 'Small: Picture']);

    await app.idle();
    expect(app.fake.variants()).toEqual(['Basic: Sign-in', 'Full: Sign-in, Picture', 'Small: Picture']);
    expect(app.fake.actions()).toEqual(['addVariant', 'include']);
  });

  it.each([
    ['VariantNameTaken', 'Another variant has this name.'],
    ['VariantLimitReached', 'A project can have at most 10 variants.'],
  ])('keeps a name that was refused with %s, until it is changed', async (code, message) => {
    const app = sample();
    app.fake.fail('addVariant', { status: 400, code });
    const key = app.queue.add('Small');
    await app.idle();
    expect(app.status(key)).toMatchObject({ isNew: true, nameFailure: { reason: 'refused', message } });

    app.queue.rename(key, 'Tiny');
    await app.idle();
    expect(app.fake.variants()).toContain('Tiny: ');
  });

  it('sends two quick changes of one module as one, and only the last one', async () => {
    const app = sample();
    const release = app.fake.hold();
    app.queue.rename(basic.id, 'Basic user', basic.version);
    app.queue.include(basic.id, picture.id, true);
    app.queue.include(basic.id, picture.id, false);
    app.queue.include(basic.id, signIn.id, false);
    release();
    await app.idle();

    expect(app.fake.state.sent.map(({ action, moduleId, body }) => [action, moduleId, body])).toEqual([
      ['renameVariant', undefined, { name: 'Basic user', version: basic.version }],
      ['include', picture.id, { isIncluded: false }],
      ['include', signIn.id, { isIncluded: false }],
    ]);
    expect(app.fake.variants()[0]).toBe('Basic user: ');
  });

  it('repeats a change whose answer was lost, and takes back a refused one', async () => {
    const app = sample();
    app.fake.fail('include', 'lost');
    app.queue.include(basic.id, picture.id, true);
    await app.idle();
    expect(app.fake.variants()[0]).toBe('Basic: Sign-in, Picture');
    expect(new Set(app.fake.state.sent.map(({ key }) => key)).size).toBe(1);

    app.fake.fail('include', { status: 400, code: 'ModuleNotFound' });
    app.queue.include(basic.id, signIn.id, false);
    await app.idle();
    expect(app.screen()[0]).toBe('Basic: Picture, Sign-in');
    expect(app.lastNotice()).toMatchObject({ tone: 'error', title: 'The modules of “Basic” were not changed', description: 'This module no longer exists.' });
    expect(app.reload).toHaveBeenCalledOnce();
  });

  it('renames twice without a conflict, and keeps a name when someone else changed it', async () => {
    const app = sample();
    app.queue.rename(basic.id, 'Small', basic.version);
    await app.idle();
    app.queue.rename(basic.id, 'Smaller', basic.version);
    await app.idle();
    expect(app.fake.variants()[0]).toBe('Smaller: Sign-in');

    app.fake.byOther.renameVariant('Full', 'Complete');
    app.queue.rename(full.id, 'Everything', full.version);
    await app.idle();
    expect(app.status(full.id)?.nameFailure).toMatchObject({ reason: 'changed' });
    await app.queue.loadLatest(full.id, 'name');
    expect(app.screen()[1]).toBe('Complete: Picture, Sign-in');
  });

  it('copies a variant with the stored name and the next number, and opens the name of the copy', async () => {
    const app = sample();
    app.fake.fail('renameVariant', { status: 400, code: 'VariantNameTaken' });
    app.queue.rename(basic.id, 'Full', basic.version);
    await app.idle();
    app.queue.duplicate(basic.id);
    app.queue.duplicate(basic.id);
    const { reveal } = app.queue.getState();
    expect(app.screen()).toEqual(['Full: Sign-in', 'Basic (2): Sign-in', 'Full: Picture, Sign-in']);
    expect(reveal).toMatchObject({ target: 'name' });
    app.queue.rename(reveal?.key ?? '', 'Medium');
    await app.idle();

    expect(app.fake.variants()).toEqual(['Basic: Sign-in', 'Medium: Sign-in', 'Full: Sign-in, Picture']);
  });

  it('keeps what was typed for a copy that could not be made', async () => {
    const app = sample();
    app.fake.fail('duplicateVariant', { status: 400, code: 'VariantLimitReached' });
    app.queue.duplicate(basic.id);
    const key = app.queue.getState().reveal?.key ?? '';
    app.queue.include(key, picture.id, true);
    app.queue.rename(key, 'Medium');
    await app.idle();

    expect(app.status(key)).toMatchObject({ isGone: true, nameFailure: { message: 'The copy could not be made.' } });
    expect(app.lastNotice()).toMatchObject({ title: '“Basic” was not duplicated', description: 'A project can have at most 10 variants.' });
    app.queue.saveAsNew(key);
    await app.idle();
    expect(app.fake.variants()[2]).toBe('Medium: Sign-in, Picture');
  });

  it('refuses a copy above the limit without asking the server', () => {
    const app = start(modules, Array.from({ length: 10 }, (_, index) => variant(`V${index + 1}`)));
    app.queue.duplicate(app.queue.view().items[0].id);

    expect(app.screen()).toHaveLength(10);
    expect(app.lastNotice()).toMatchObject({ tone: 'error', description: 'A project can have at most 10 variants.' });
  });

  it('moves a variant, and takes a move back whose place is gone', async () => {
    const app = sample();
    app.queue.move(full.id, 0);
    await app.idle();
    expect(app.fake.variants()).toEqual(['Full: Sign-in, Picture', 'Basic: Sign-in']);
    expect(app.fake.state.sent[0].body).toEqual({ afterVariantId: null });

    app.fake.fail('moveVariant', { status: 409, code: 'VariantMoveTargetChanged' });
    app.queue.move(full.id, 1);
    expect(app.screen()).toEqual(['Basic: Sign-in', 'Full: Picture, Sign-in']);
    await app.idle();
    expect(app.screen()).toEqual(['Full: Picture, Sign-in', 'Basic: Sign-in']);
    expect(app.lastNotice()).toMatchObject({ title: '“Full” was not moved', description: 'Someone changed the place it was moved to.' });
  });

  it('keeps the name typed in an open input of a variant that someone else deleted', async () => {
    const app = sample();
    app.queue.lastSeen.set(basic.id, basic);
    app.queue.setDraft('name', { kind: 'name', key: basic.id, text: 'Small', baseVersion: basic.version });
    app.fake.byOther.removeVariant('Basic');
    await app.queue.refresh();

    expect(app.status(basic.id)).toMatchObject({ isGone: true });
    app.queue.saveAsNew(basic.id);
    await app.idle();
    expect(app.fake.variants()).toEqual(['Full: Sign-in, Picture', 'Small: Sign-in']);
  });
});
