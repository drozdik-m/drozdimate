import { beforeEach, describe, expect, it } from 'vitest';
import { currentUser, server } from '@/test/msw';
import { queueList } from '@/test/queueList';
import { module, variantsServer } from '@/test/variantsServer';
import { toModules } from '../api';
import type { QueueNotice } from '../changes/changeQueue';
import type { ModuleItem } from './moduleItem';
import { ModuleQueue } from './moduleQueue';

const projectId = '0193f0b6-0000-7000-8000-000000000001';

/** A queue on a fake server, with its list in a query cache. The shared behavior is tested with the boundaries */
function start(initial: readonly ModuleItem[]) {
  const fake = variantsServer(initial);
  server.use(currentUser(), ...fake.handlers);
  const list = queueList(`${projectId}/modules`, initial, toModules);
  const notices: QueueNotice[] = [];
  const queue = new ModuleQueue({
    projectId,
    ...list.access,
    notify: (notice) => notices.push(notice),
    delays: [0, 0],
  });
  const view = () => queue.view();
  return {
    fake,
    queue,
    notices,
    screen: () => view().items.map(({ text }) => text),
    itemOf: (name: string) => view().items.find(({ text }) => text === name) as ModuleItem,
    status: (key: string) => view().statuses.get(key),
    idle: () => list.idle(queue),
    lastNotice: () => notices[notices.length - 1],
  };
}

describe('ModuleQueue', () => {
  let modules: ModuleItem[];
  beforeEach(() => {
    modules = [module('Sign-in'), module('Payments', { color: 'indigo', description: 'By card' }), module('Reports', { color: 'blue' })];
  });

  it('adds modules at once, each with the color the server gives it', async () => {
    const app = start(modules);
    const [first] = app.queue.add(undefined, ['Photos']);
    const [second] = app.queue.add(undefined, ['Chat']);
    expect([first, second].map((key) => app.queue.view().items.find(({ id }) => id === key)?.color)).toEqual(['cyan', 'teal']);

    await app.idle();
    expect(app.fake.names()).toEqual(['Sign-in', 'Payments', 'Reports', 'Photos', 'Chat']);
    expect(app.fake.state.sent.map(({ body }) => body)).toEqual([{ name: 'Photos' }, { name: 'Chat' }]);
    expect(app.fake.state.modules.map(({ color }) => color)).toEqual(['violet', 'indigo', 'blue', 'cyan', 'teal']);
    await expect(app.queue.whenStored(first)).resolves.toBe(app.fake.byName('Photos').id);
  });

  it.each([
    ['ModuleNameTaken', 'Another module has this name.'],
    ['ModuleLimitReached', 'A project can have at most 30 modules.'],
  ])('keeps a name that was refused with %s, and says why', async (code, message) => {
    const app = start(modules);
    app.fake.fail('add', { status: 400, code });
    const [key] = app.queue.add(undefined, ['Photos']);
    await app.idle();

    expect(app.screen()).toContain('Photos');
    expect(app.status(key)).toMatchObject({ isNew: true, textFailure: { reason: 'refused', message } });
    await expect(app.queue.whenStored(key)).rejects.toThrow(message);
  });

  it('stores a name, a description and a color after another without a conflict', async () => {
    const app = start(modules);
    const { id, version } = modules[1];
    app.queue.changeText(id, 'Online payments', version);
    app.queue.describe(id, 'By card or transfer', version);
    app.queue.recolor(id, 'pink');
    await app.idle();

    expect(app.fake.actions()).toEqual(['rename', 'describe', 'recolor']);
    expect(app.fake.find(id)).toMatchObject({ text: 'Online payments', description: 'By card or transfer', color: 'pink' });
    expect(app.queue.getState().operations).toEqual([]);
  });

  it('keeps a name when someone else changed the module meanwhile', async () => {
    const app = start(modules);
    const { id, version } = modules[1];
    app.fake.byOther.edit('Payments', { color: 'gray' });
    app.queue.changeText(id, 'Online payments', version);
    await app.idle();

    expect(app.status(id)?.textFailure).toMatchObject({ reason: 'changed' });
    expect(app.itemOf('Online payments')).toMatchObject({ color: 'gray' });
  });

  it('refuses a name that is too long without asking the server', async () => {
    const app = start(modules);
    const [key] = app.queue.add(undefined, ['x'.repeat(61)]);
    await app.idle();

    expect(app.fake.state.sent).toEqual([]);
    expect(app.status(key)?.textFailure).toBeDefined();
  });

  it('moves a module, and takes a move back whose place is gone', async () => {
    const app = start(modules);
    app.queue.move(modules[2].id, undefined, null);
    expect(app.screen()).toEqual(['Reports', 'Sign-in', 'Payments']);
    await app.idle();
    expect(app.fake.names()).toEqual(['Reports', 'Sign-in', 'Payments']);

    app.fake.fail('move', { status: 409, code: 'ModuleMoveTargetChanged' });
    app.queue.move(modules[2].id, undefined, modules[1].id);
    await app.idle();
    expect(app.screen()).toEqual(['Reports', 'Sign-in', 'Payments']);
    expect(app.lastNotice()).toMatchObject({ tone: 'error', description: 'Someone changed the place it was moved to.' });
  });

  it('keeps the row with the typed name of a module that someone else deleted', async () => {
    const app = start(modules);
    app.fake.byOther.remove('Payments');
    app.queue.changeText(modules[1].id, 'Online payments', modules[1].version);
    await app.idle();

    expect(app.screen()).toContain('Online payments');
    expect(app.status(modules[1].id)).toMatchObject({ isGone: true, textFailure: { reason: 'missing' } });
  });

  it('stores a repeated request once when its answer was lost', async () => {
    const app = start(modules);
    app.fake.fail('add', 'lost');
    app.queue.add(undefined, ['Photos']);
    await app.idle();

    expect(app.fake.names()).toEqual(['Sign-in', 'Payments', 'Reports', 'Photos']);
    expect(new Set(app.fake.state.sent.map(({ key }) => key)).size).toBe(1);
  });
});
