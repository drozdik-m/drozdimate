import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { checkSession, holdSession } from '@/lib/api/sessionHold';
import { currentUser, defaultCurrentUser, server } from '@/test/msw';
import { workItem, workItemsServer } from '@/test/workItemsServer';
import { toWorkItems, type WorkItem } from '../api';
import type { WorkItemNotice } from './workItemQueue';
import { WorkItemQueue } from './workItemQueue';
import { flattenWorkItems, rowsOfArea } from './workItemTree';

const projectId = '0193f0b6-0000-7000-8000-000000000001';
const area = 'area-1';
const other = 'area-2';
const top = { areaId: area, parentWorkItemId: null };

/** A queue on a fake server, with a plain variable in place of the query cache */
function start(initial: readonly WorkItem[]) {
  const fake = workItemsServer(initial);
  server.use(...fake.handlers);
  let cached = initial;
  const notices: WorkItemNotice[] = [];
  const queue = new WorkItemQueue({
    projectId,
    read: () => cached,
    write: (items) => {
      cached = items;
    },
    refetch: async () => {
      const response = await fetch(`${window.location.origin}/api/projects/${projectId}/work-items`);
      if (!response.ok) {
        throw new ApiError(response.status);
      }
      cached = toWorkItems(((await response.json()) as { items: Parameters<typeof toWorkItems>[0] }).items);
      return cached;
    },
    cancelRefetch: () => Promise.resolve(),
    notify: (notice) => notices.push(notice),
    delays: [0, 0],
  });
  const stop = queue.connect();

  const show = (items: readonly WorkItem[], areaId = area) =>
    rowsOfArea(flattenWorkItems(items, new Set()), areaId).rows.map(({ item, level }) => '-'.repeat(level - 1) + item.name);
  return {
    fake,
    queue,
    notices,
    stop,
    screen: (areaId?: string) => show(queue.view().items, areaId),
    stored: (areaId?: string) => show(fake.state.items, areaId),
    /** Everything is stored or failed */
    idle: () =>
      vi.waitFor(() => {
        expect(queue.getState().operations.filter((operation) => operation.state !== 'failed')).toEqual([]);
        expect(queue['isRunning']).toBe(false);
      }),
    status: (key: string) => queue.view().statuses.get(key),
    actions: () => fake.state.sent.map((request) => request.action),
  };
}

function sample() {
  const login = workItem('Login', area);
  const form = workItem('Form', area, login.id, 'Two fields');
  const reset = workItem('Reset', area, login.id);
  const report = workItem('Report', area);
  return { login, form, reset, report, items: [login, form, reset, report] };
}

describe('WorkItemQueue', () => {
  let data: ReturnType<typeof sample>;
  beforeEach(() => {
    data = sample();
  });

  describe('adding and renaming', () => {
    it('shows an added item at once and stores items in the order they were typed', async () => {
      const app = start(data.items);

      app.queue.add(top, 'One');
      app.queue.add(top, 'Two');
      app.queue.add({ ...top, parentWorkItemId: data.report.id }, 'Under');

      expect(app.screen()).toEqual(['Login', '-Form', '-Reset', 'Report', '-Under', 'One', 'Two']);
      await app.idle();
      expect(app.stored()).toEqual(app.screen());
      expect(new Set(app.fake.state.sent.map((request) => request.key)).size).toBe(3);
    });

    it('keeps the key of an item once it is stored', async () => {
      const app = start(data.items);
      const key = app.queue.add(top, 'One');
      expect(app.status(key)).toMatchObject({ isNew: true, isSaving: true });

      await app.idle();

      expect(app.queue.view().items.find((item) => item.name === 'One')?.id).toBe(key);
      expect(app.queue.idOf(key)).toBe(app.fake.byName('One')?.id);
      expect(app.status(key)).toBeUndefined();
    });

    it('renames an item that is still being added, after it is stored', async () => {
      const app = start(data.items);
      const release = app.fake.hold();
      const key = app.queue.add(top, 'One');
      await vi.waitFor(() => expect(app.actions()).toEqual(['add']));

      app.queue.rename(key, 'First');
      expect(app.screen()).toContain('First');
      release();
      await app.idle();

      expect(app.actions()).toEqual(['add', 'rename']);
      expect(app.stored()).toContain('First');
    });

    it('sends only the newest of several names typed while waiting', async () => {
      const app = start(data.items);
      const release = app.fake.hold();
      app.queue.add(top, 'Blocks');
      app.queue.rename(data.login.id, 'Sign in');
      app.queue.rename(data.login.id, 'Sign-in');
      release();
      await app.idle();

      expect(app.actions()).toEqual(['add', 'rename']);
      expect(app.stored()[0]).toBe('Sign-in');
    });

    it('does not conflict with its own earlier changes', async () => {
      const app = start(data.items);
      const seen = data.login.version;

      app.queue.rename(data.login.id, 'Sign in', seen);
      app.queue.describe(data.login.id, 'With a password', seen);
      await app.idle();

      expect(app.queue.getState().operations).toEqual([]);
      expect(app.fake.find(data.login.id)).toMatchObject({ name: 'Sign in', description: 'With a password' });
    });

    it('conflicts with a change of someone else, even one fetched while typing', async () => {
      const app = start(data.items);
      const seen = data.login.version;
      app.fake.state.items = app.fake.state.items.map((item) => (item.id === data.login.id ? { ...item, name: 'Theirs', version: 'v2' } : item));
      await app.queue.refresh();

      app.queue.rename(data.login.id, 'Mine', seen);
      await app.idle();

      expect(app.status(data.login.id)?.nameFailure).toMatchObject({ reason: 'changed' });
      expect(app.screen()[0]).toBe('Mine');

      await app.queue.loadLatest(data.login.id, 'name');
      expect(app.screen()[0]).toBe('Theirs');
    });
  });

  describe('failures of typed text', () => {
    it('keeps a refused item with its reason, and stores it on retry', async () => {
      const app = start(data.items);
      app.fake.fail('add', { status: 409, code: 'WorkBreakdownBusy' });
      const key = app.queue.add(top, 'One');
      await app.idle();

      expect(app.status(key)?.nameFailure).toMatchObject({ reason: 'refused' });
      expect(app.screen()).toContain('One');

      app.queue.retry(key, 'name');
      await app.idle();
      expect(app.stored()).toContain('One');
    });

    it('stores an item once when the answer is lost', async () => {
      const app = start(data.items);
      app.fake.fail('add', 'lost');
      app.queue.add(top, 'One');
      await app.idle();

      const [first, second] = app.fake.state.sent;
      expect(second).toEqual(first);
      expect(app.stored().filter((name) => name === 'One')).toHaveLength(1);
    });

    it('repeats an add with an unknown outcome unchanged, and then sends the text edited meanwhile', async () => {
      const app = start(data.items);
      app.fake.fail('add', 'lost', 'offline', 'offline');
      const key = app.queue.add(top, 'One');
      await app.idle();
      expect(app.status(key)?.nameFailure).toMatchObject({ reason: 'unknown' });

      app.queue.rename(key, 'First');
      await app.idle();

      expect(app.actions()).toEqual(['add', 'add', 'add', 'add', 'rename']);
      expect(new Set(app.fake.state.sent.slice(0, 4).map((request) => JSON.stringify(request))).size).toBe(1);
      expect(app.stored().filter((name) => name === 'First' || name === 'One')).toEqual(['First']);
      expect(app.queue.isSettled).toBe(true);
    });

    it('drops a refused text when discarded, and a new item with it', async () => {
      const app = start(data.items);
      app.fake.fail('add', { status: 400, code: 'WorkItemLimitReached' });
      app.fake.fail('rename', { status: 400, code: 'WorkItemNameTooLong' });
      const key = app.queue.add(top, 'One');
      app.queue.rename(data.login.id, 'Mine');
      await app.idle();

      app.queue.discard(key, 'name');
      app.queue.discard(data.login.id, 'name');

      expect(app.screen()).toEqual(['Login', '-Form', '-Reset', 'Report']);
      expect(app.queue.isSettled).toBe(true);
    });

    it('sends the other changes although one failed, also of the same item', async () => {
      const app = start(data.items);
      app.fake.fail('rename', { status: 409, code: 'WorkItemChanged' });
      app.queue.rename(data.report.id, 'Mine');
      app.queue.move(data.report.id, top, null);
      app.queue.add(top, 'One');
      await app.idle();

      expect(app.stored()).toEqual(['Report', 'Login', '-Form', '-Reset', 'One']);
      expect(app.screen()[0]).toBe('Mine');
    });

    it('keeps the text of an item someone else deleted, and saves it as a new item', async () => {
      const app = start(data.items);
      app.fake.state.items = app.fake.state.items.filter((item) => item.id !== data.form.id);
      app.queue.describe(data.form.id, 'Three fields');
      await app.idle();

      expect(app.status(data.form.id)).toMatchObject({ isGone: true, descriptionFailure: { reason: 'missing' } });
      expect(app.screen()).toContain('Form');

      app.queue.saveAsNew(data.form.id);
      await app.idle();
      expect(app.stored()).toEqual(['Login', '-Reset', 'Report', 'Form']);
      expect(app.fake.byName('Form')).toMatchObject({ description: 'Three fields', parentWorkItemId: null });
      expect(app.queue.isSettled).toBe(true);
    });

    it('turns text in an open input into a kept row when its item disappears', async () => {
      const app = start(data.items);
      app.queue.lastSeen.set(data.form.id, data.form);
      app.queue.setDraft('input', { kind: 'name', key: data.form.id, text: 'Better form' });
      app.queue.setDraft('new', { kind: 'new', key: 'new-key', place: { ...top, parentWorkItemId: data.form.id }, text: 'Child' });
      app.fake.state.items = app.fake.state.items.filter((item) => item.id !== data.form.id);

      await app.queue.refresh();

      expect(app.queue.getState().drafts.size).toBe(0);
      expect(app.screen()).toEqual(expect.arrayContaining(['Better form', 'Child']));
      expect(app.status('new-key')).toMatchObject({ isGone: true });
    });

    it('remembers that the project is gone', async () => {
      const app = start(data.items);
      app.fake.fail('add', { status: 404 });
      app.fake.state.readStatus = 404;
      app.queue.add(top, 'One');
      await app.idle();

      expect(app.queue.getState().isProjectGone).toBe(true);
    });
  });

  describe('moving and duplicating', () => {
    it('moves a subtree into another area without a message', async () => {
      const app = start(data.items);
      app.queue.move(data.login.id, { areaId: other, parentWorkItemId: null }, null);
      expect(app.screen(other)).toEqual(['Login', '-Form', '-Reset']);
      await app.idle();
      expect(app.stored(other)).toEqual(['Login', '-Form', '-Reset']);

      expect(app.notices).toEqual([]);
    });

    it('takes a refused move back and says why', async () => {
      const app = start(data.items);
      app.fake.fail('move', { status: 409, code: 'WorkItemMoveTargetChanged' });
      app.queue.move(data.report.id, top, null);
      expect(app.screen()[0]).toBe('Report');
      await app.idle();

      expect(app.screen()).toEqual(['Login', '-Form', '-Reset', 'Report']);
      expect(app.notices[app.notices.length - 1]).toMatchObject({ tone: 'error', title: '"Report" was not moved' });
    });

    it('copies a subtree once, and a name typed for the copy follows', async () => {
      const app = start(data.items);
      const release = app.fake.hold();
      const copyKey = app.queue.duplicate(data.login.id) as string;
      expect(app.queue.duplicate(data.login.id)).toBeUndefined();
      app.queue.rename(copyKey, 'Logout');
      expect(app.screen()).toEqual(['Login', '-Form', '-Reset', 'Logout', '-Form', '-Reset', 'Report']);
      release();
      await app.idle();

      expect(app.stored()).toEqual(app.screen());
      expect(app.queue.view().items.some((item) => item.id === copyKey)).toBe(true);
      expect(app.actions()).toEqual(['duplicate', 'rename']);
    });

    it('keeps a name typed for a copy that could not be made', async () => {
      const app = start(data.items);
      app.fake.fail('duplicate', { status: 400, code: 'WorkItemLimitReached' });
      const copyKey = app.queue.duplicate(data.report.id) as string;
      app.queue.rename(copyKey, 'Summary');
      await app.idle();

      expect(app.status(copyKey)).toMatchObject({ isGone: true, nameFailure: { reason: 'missing' } });
      expect(app.screen()).toContain('Summary');
    });
  });

  describe('deleting and undoing', () => {
    it('undoes a delete that is still being sent', async () => {
      const app = start(data.items);
      const release = app.fake.hold();
      app.queue.remove(data.login.id);
      expect(app.screen()).toEqual(['Report']);

      app.notices[0].undo?.();
      expect(app.screen()).toEqual(['Login', '-Form', '-Reset', 'Report']);
      release();
      await app.idle();

      expect(app.actions()).toEqual(['remove', 'restore']);
      expect(app.stored()).toEqual(['Login', '-Form', '-Reset', 'Report']);
      expect(app.fake.byName('Form')?.description).toBe('Two fields');
      expect(app.queue.getState().deletes).toEqual([]);
    });

    it('undoes a parent and then its child, although the parent has a new id', async () => {
      const app = start(data.items);
      app.queue.remove(data.form.id);
      app.queue.remove(data.login.id);
      await app.idle();
      const [child, parent] = app.queue.getState().deletes;

      app.queue.undoDelete(parent.id);
      app.queue.undoDelete(child.id);
      await app.idle();

      expect(app.stored()).toEqual(['Login', '-Form', '-Reset', 'Report']);
      expect(app.screen()).toEqual(app.stored());
      expect(app.queue.view().items.map((item) => item.id)).toEqual(expect.arrayContaining(data.items.map((item) => item.id)));
    });

    it('stores a name typed while the undo is on its way', async () => {
      const app = start(data.items);
      app.queue.remove(data.report.id);
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      app.queue.rename(data.report.id, 'Summary');
      await app.idle();

      expect(app.stored()).toContain('Summary');
      expect(app.queue.isSettled).toBe(true);
    });

    it('sends one undo for repeated clicks', async () => {
      const app = start(data.items);
      app.queue.remove(data.report.id);
      const [{ id }] = app.queue.getState().deletes;
      app.queue.undoDelete(id);
      app.queue.undoDelete(id);
      await app.idle();

      expect(app.actions()).toEqual(['remove', 'restore']);
    });

    it('finds out that a delete with a lost answer was stored, and can undo it', async () => {
      const app = start(data.items);
      app.fake.fail('remove', 'lost', 'offline', 'offline');
      app.queue.remove(data.login.id);
      await app.idle();
      await vi.waitFor(() => expect(app.queue.getState().deletes[0]).toMatchObject({ state: 'ready', copy: expect.anything() as unknown }));

      expect(new Set(app.fake.state.sent.map((request) => request.key)).size).toBe(1);
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();
      expect(app.stored()).toEqual(['Login', '-Form', '-Reset', 'Report']);
    });

    it('shows an item again when its delete never arrived', async () => {
      const app = start(data.items);
      app.fake.fail('remove', 'offline', 'offline', 'offline');
      app.queue.remove(data.login.id);
      await app.idle();

      expect(app.screen()).toEqual(['Login', '-Form', '-Reset', 'Report']);
      expect(app.queue.getState().deletes).toEqual([]);
    });

    it('repeats a failed undo with the same key, so the items come back once', async () => {
      const app = start(data.items);
      app.queue.remove(data.login.id);
      await app.idle();
      app.fake.fail('restore', 'lost', 'offline', 'offline');
      const [{ id }] = app.queue.getState().deletes;
      app.queue.undoDelete(id);
      await app.idle();
      expect(app.queue.getState().deletes[0].state).toBe('ready');

      app.queue.undoDelete(id);
      await app.idle();

      expect(new Set(app.fake.state.sent.slice(1).map((request) => request.key)).size).toBe(1);
      expect(app.stored()).toEqual(['Login', '-Form', '-Reset', 'Report']);
      expect(app.screen()).toEqual(app.stored());
    });

    it('brings unsaved text back with its item', async () => {
      const app = start(data.items);
      app.fake.fail('rename', { status: 409, code: 'WorkItemChanged' });
      app.queue.rename(data.form.id, 'Better form');
      await app.idle();
      app.queue.remove(data.login.id);
      expect(app.queue.isSettled).toBe(false);
      await app.idle();

      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();

      expect(app.screen()).toContain('-Better form');
      expect(app.status(data.form.id)?.nameFailure).toBeDefined();
    });

    it('keeps the entry with the reason when an undo is refused', async () => {
      const app = start(data.items);
      app.queue.remove(data.report.id);
      await app.idle();
      app.fake.fail('restore', { status: 404 });
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();

      expect(app.queue.getState().deletes).toHaveLength(1);
      expect(app.notices[app.notices.length - 1]).toMatchObject({ title: '"Report" was not restored', description: 'Its area no longer exists.' });
    });
  });

  describe('the end of the session', () => {
    it('waits, and continues with the same keys for the same person only', async () => {
      const app = start(data.items);
      holdSession(defaultCurrentUser.id);
      app.fake.fail('add', { status: 401 });
      app.queue.add(top, 'One');
      app.queue.add(top, 'Two');
      await vi.waitFor(() => expect(app.queue['isRunning']).toBe(false));
      expect(app.actions()).toEqual(['add']);
      expect(app.screen()).toEqual(expect.arrayContaining(['One', 'Two']));

      server.use(currentUser({ id: '0193f0a8-0000-7000-8000-000000000002' }));
      await checkSession();
      expect(app.actions()).toEqual(['add']);

      server.use(currentUser());
      await checkSession();
      await app.idle();

      expect(app.stored()).toEqual(['Login', '-Form', '-Reset', 'Report', 'One', 'Two']);
      expect(app.fake.state.sent[1]).toEqual(app.fake.state.sent[0]);
      app.stop();
    });
  });

  describe('settle', () => {
    it('resolves once everything is stored, and gives up after the time', async () => {
      const app = start(data.items);
      const release = app.fake.hold();
      app.queue.add(top, 'One');

      await expect(app.queue.settle(20)).resolves.toBe(false);
      const settled = app.queue.settle(2000);
      release();
      await expect(settled).resolves.toBe(true);
    });

    it('does not wait for a change that failed', async () => {
      const app = start(data.items);
      app.fake.fail('add', { status: 400 });
      app.queue.add(top, 'One');
      await app.idle();

      await expect(app.queue.settle(60_000)).resolves.toBe(false);
    });
  });
});
