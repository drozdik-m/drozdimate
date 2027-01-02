import { waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkSession, holdSession } from '@/lib/api/sessionHold';
import { currentUser, defaultCurrentUser, server } from '@/test/msw';
import { queueList } from '@/test/queueList';
import { workItem, workItemsServer } from '@/test/workItemsServer';
import { toWorkItems, type WorkItem } from '../api';
import type { WorkItemNotice } from './workItemQueue';
import { WorkItemQueue } from './workItemQueue';
import { flattenWorkItems, rowsOfArea } from './workItemTree';

const projectId = '0193f0b6-0000-7000-8000-000000000001';
const area = 'area-1';
const other = 'area-2';
const top = { areaId: area, parentWorkItemId: null };

/** A queue on a fake server, with its list in a query cache */
function start(initial: readonly WorkItem[], moduleIds?: () => readonly string[]) {
  const fake = workItemsServer(initial, undefined, moduleIds);
  server.use(...fake.handlers);
  const list = queueList(`${projectId}/work-items`, initial, (answer: { items: Parameters<typeof toWorkItems>[0] }) => toWorkItems(answer.items));
  const notices: WorkItemNotice[] = [];
  const queue = new WorkItemQueue({
    projectId,
    ...list.access,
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
    idle: () => list.idle(queue),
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
      await waitFor(() => expect(app.actions()).toEqual(['add']));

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

    it('sends the newest name when it is typed again before the first one is sent', async () => {
      const app = start(data.items);

      app.queue.rename(data.login.id, 'Sign in');
      app.queue.rename(data.login.id, 'Sign-in');
      await app.idle();

      expect(app.actions()).toEqual(['rename']);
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
      app.fake.fail('add', { status: 409, code: 'ProjectBusy' });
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

  describe('estimates', () => {
    const texts = (optimistic: string, mostLikely: string, pessimistic: string) => ({ optimistic, mostLikely, pessimistic });
    const estimated = { optimistic: 1, mostLikely: 2, pessimistic: 6 };
    /** What the screen and the server hold for an item */
    const both = (app: ReturnType<typeof start>, id: string) => [
      app.queue.view().items.find((item) => item.id === id)?.estimate,
      app.fake.find(app.queue.idOf(id) ?? '')?.estimate,
    ];
    const changeOnServer = (app: ReturnType<typeof start>, id: string, change: Partial<WorkItem>) => {
      app.fake.state.items = app.fake.state.items.map((item) => (item.id === id ? { ...item, ...change } : item));
    };

    it('shows an estimate at once, stores it, replaces it and removes it', async () => {
      const app = start(data.items);
      const release = app.fake.hold();

      app.queue.estimate(data.form.id, texts('1', '2', ' 6 '));
      expect(both(app, data.form.id)).toEqual([estimated, null]);
      expect(app.status(data.form.id)).toMatchObject({ isSaving: true });
      release();
      await app.idle();
      expect(both(app, data.form.id)).toEqual([estimated, estimated]);
      expect(app.status(data.form.id)).toBeUndefined();

      app.queue.estimate(data.form.id, texts('0', '0,25', '0.5'));
      await app.idle();
      expect(both(app, data.form.id)[1]).toEqual({ optimistic: 0, mostLikely: 0.25, pessimistic: 0.5 });

      app.queue.estimate(data.form.id, texts('', '', ''));
      await app.idle();
      expect(both(app, data.form.id)).toEqual([null, null]);
      expect(app.queue.isSettled).toBe(true);
    });

    it('does not conflict with its own earlier estimates, and sends only the newest one that waits', async () => {
      const app = start(data.items);
      const seen = data.form.estimateVersion;
      const release = app.fake.hold();

      app.queue.estimate(data.form.id, texts('1', '2', '6'), seen);
      await waitFor(() => expect(app.actions()).toEqual(['estimate']));
      app.queue.estimate(data.form.id, texts('2', '3', '7'), seen);
      app.queue.estimate(data.form.id, texts('3', '4', '8'), seen);
      release();
      await app.idle();

      expect(app.actions()).toEqual(['estimate', 'estimate']);
      expect(both(app, data.form.id)[1]).toEqual({ optimistic: 3, mostLikely: 4, pessimistic: 8 });
      expect(app.notices).toEqual([]);
    });

    it('stores an estimate and a name of one item side by side', async () => {
      const app = start(data.items);

      app.queue.rename(data.form.id, 'Login form', data.form.version);
      app.queue.estimate(data.form.id, texts('1', '2', '6'), data.form.estimateVersion);
      app.queue.rename(data.form.id, 'Sign-in form', data.form.version);
      await app.idle();

      expect(app.fake.find(data.form.id)).toMatchObject({ name: 'Sign-in form', estimate: estimated });
      expect(app.notices).toEqual([]);
    });

    it('does not conflict when someone else renames the item, and the other way round', async () => {
      const app = start(data.items);
      changeOnServer(app, data.form.id, { name: 'Theirs', version: 'v2' });
      changeOnServer(app, data.reset.id, { estimate: estimated, estimateVersion: 'e2' });

      app.queue.estimate(data.form.id, texts('1', '2', '6'), data.form.estimateVersion);
      app.queue.rename(data.reset.id, 'Mine', data.reset.version);
      await app.idle();

      expect(app.fake.find(data.form.id)).toMatchObject({ name: 'Theirs', estimate: estimated });
      expect(app.fake.find(data.reset.id)).toMatchObject({ name: 'Mine', estimate: estimated });
      expect(app.screen()).toEqual(app.stored());
    });

    it('estimates an item that is still being added', async () => {
      const app = start(data.items);
      const key = app.queue.add(top, 'One');
      app.queue.estimate(key, texts('1', '2', '6'));
      await app.idle();

      expect(app.actions()).toEqual(['add', 'estimate']);
      expect(app.fake.byName('One')?.estimate).toEqual(estimated);
    });

    it('stores an estimate once when the answer is lost', async () => {
      const app = start(data.items);
      app.fake.fail('estimate', 'lost');
      app.queue.estimate(data.form.id, texts('1', '2', '6'));
      await app.idle();

      const [first, second] = app.fake.state.sent;
      expect(second).toEqual(first);
      expect(both(app, data.form.id)).toEqual([estimated, estimated]);
      expect(app.queue.isSettled).toBe(true);
    });

    it('repeats one with an unknown outcome unchanged, and then sends the numbers typed meanwhile', async () => {
      const app = start(data.items);
      app.fake.fail('estimate', 'lost', 'offline', 'offline');
      app.queue.estimate(data.form.id, texts('1', '2', '6'));
      await app.idle();
      expect(app.status(data.form.id)).toMatchObject({ estimateFailure: { reason: 'unknown' }, typedEstimate: texts('1', '2', '6') });

      app.queue.estimate(data.form.id, texts('2', '3', '7'));
      await app.idle();

      expect(new Set(app.fake.state.sent.slice(0, 4).map((request) => JSON.stringify(request))).size).toBe(1);
      expect(both(app, data.form.id)[1]).toEqual({ optimistic: 2, mostLikely: 3, pessimistic: 7 });
      expect(app.queue.isSettled).toBe(true);
    });

    it('keeps refused numbers beside the stored ones, and stores them on retry', async () => {
      const app = start(data.items.map((item) => (item.id === data.form.id ? { ...item, estimate: estimated } : item)));
      app.fake.fail('estimate', { status: 409, code: 'ProjectBusy' });
      app.queue.estimate(data.form.id, texts('2', '3', '7'));
      await app.idle();

      expect(both(app, data.form.id)[0]).toEqual(estimated);
      expect(app.status(data.form.id)).toMatchObject({ estimateFailure: { reason: 'refused' }, typedEstimate: texts('2', '3', '7') });
      expect(app.status(data.form.id)?.nameFailure).toBeUndefined();
      expect(app.queue.hasUnsavedText).toBe(true);

      app.queue.retry(data.form.id, 'estimate');
      await app.idle();
      expect(both(app, data.form.id)[1]).toEqual({ optimistic: 2, mostLikely: 3, pessimistic: 7 });
    });

    it('conflicts with an estimate of someone else, and loads it', async () => {
      const app = start(data.items);
      changeOnServer(app, data.form.id, { estimate: estimated, estimateVersion: 'e2' });
      await app.queue.refresh();

      app.queue.estimate(data.form.id, texts('2', '3', '7'), data.form.estimateVersion);
      await app.idle();
      expect(app.status(data.form.id)).toMatchObject({ estimateFailure: { reason: 'changed' } });
      expect(both(app, data.form.id)).toEqual([estimated, estimated]);

      await app.queue.loadLatest(data.form.id, 'estimate');
      expect(app.status(data.form.id)).toBeUndefined();
      expect(app.queue.isSettled).toBe(true);
    });

    it('discards an estimate alone, not the refused name beside it', async () => {
      const app = start(data.items);
      app.fake.fail('rename', { status: 409, code: 'WorkItemChanged' });
      app.fake.fail('estimate', { status: 409, code: 'WorkItemEstimateChanged' });
      app.queue.rename(data.form.id, 'Mine');
      app.queue.estimate(data.form.id, texts('2', '3', '7'));
      await app.idle();

      app.queue.discard(data.form.id, 'estimate');

      expect(app.status(data.form.id)).toMatchObject({ nameFailure: { reason: 'changed' } });
      expect(app.status(data.form.id)?.typedEstimate).toBeUndefined();
    });

    it('keeps the numbers of an item that got children meanwhile', async () => {
      const app = start(data.items);
      app.fake.state.items = [...app.fake.state.items, workItem('Fields', area, data.form.id)];
      app.queue.estimate(data.form.id, texts('1', '2', '6'));
      await app.idle();

      expect(app.status(data.form.id)).toMatchObject({
        estimateFailure: { reason: 'refused', message: 'This item has children now, so it is not estimated itself.' },
        typedEstimate: texts('1', '2', '6'),
      });
      expect(both(app, data.form.id)).toEqual([null, null]);
    });

    it('turns numbers in open inputs into a kept change when the item gets children, and asks for the missing one on retry', async () => {
      const app = start(data.items);
      app.queue.lastSeen.set(data.form.id, data.form);
      app.queue.setDraft('input', { kind: 'estimate', key: data.form.id, texts: texts('1', '', '6') });
      app.queue.setDraft('other', { kind: 'estimate', key: data.reset.id, texts: texts('4', '', '') });
      const child = workItem('Fields', area, data.form.id);
      app.fake.state.items = [...app.fake.state.items, child];

      await app.queue.refresh();
      expect([...app.queue.getState().drafts.keys()]).toEqual(['other']);
      expect(app.status(data.form.id)).toMatchObject({ estimateFailure: { reason: 'refused' }, typedEstimate: texts('1', '', '6') });

      app.fake.state.items = app.fake.state.items.filter((item) => item.id !== child.id);
      await app.queue.refresh();
      app.queue.retry(data.form.id, 'estimate');
      expect(app.status(data.form.id)?.estimateFailure?.message).toBe('Enter the most likely effort too.');
      expect(app.actions()).toEqual([]);
    });

    it.each([
      ['valid', texts('1', '2', '6'), estimated],
      ['incomplete', texts('1', '', '6'), null],
    ])('keeps %s numbers of an item someone else deleted, and saves it as a new item', async (_, typed, expected) => {
      const app = start(data.items);
      app.queue.lastSeen.set(data.form.id, data.form);
      app.queue.setDraft('input', { kind: 'estimate', key: data.form.id, texts: typed });
      app.fake.state.items = app.fake.state.items.filter((item) => item.id !== data.form.id);
      await app.queue.refresh();
      expect(app.status(data.form.id)).toMatchObject({ isGone: true, estimateFailure: { reason: 'missing' }, typedEstimate: typed });

      app.queue.saveAsNew(data.form.id);
      await app.idle();

      expect(app.fake.byName('Form')).toMatchObject({ description: 'Two fields', estimate: expected });
      expect(app.queue.isSettled).toBe(true);
    });

    describe('of subtrees', () => {
      const kept = { optimistic: 10, mostLikely: 20, pessimistic: 30 };
      /** Login keeps an estimate of its own, Form has one, Reset has none */
      const withEstimates = () =>
        data.items.map((item) => (item.id === data.login.id ? { ...item, estimate: kept } : item.id === data.form.id ? { ...item, estimate: estimated } : item));
      const estimatesOf = (items: readonly WorkItem[]) => items.map((item) => [item.name, item.estimate]);

      it('copies them at once, and the copies can be estimated on their own', async () => {
        const app = start(withEstimates());
        const copyKey = app.queue.duplicate(data.login.id) as string;
        const copies = () => app.queue.view().items.filter((item) => item.id === copyKey || item.parentWorkItemId === copyKey);
        expect(estimatesOf(copies())).toEqual([['Login', kept], ['Form', estimated], ['Reset', null]]);

        const formCopyKey = copies()[1].id;
        app.queue.estimate(formCopyKey, texts('2', '3', '7'));
        await app.idle();

        expect(app.notices.filter((notice) => notice.tone === 'error')).toEqual([]);
        expect(app.fake.find(data.form.id)?.estimate).toEqual(estimated);
        expect(app.fake.find(app.queue.idOf(formCopyKey) ?? '')?.estimate).toEqual({ optimistic: 2, mostLikely: 3, pessimistic: 7 });
      });

      it('brings them back with an undo, before and after the server answers', async () => {
        const app = start(withEstimates());
        app.queue.remove(data.login.id);
        await app.idle();
        const release = app.fake.hold();
        app.queue.undoDelete(app.queue.getState().deletes[0].id);
        const before = estimatesOf(app.queue.view().items);
        release();
        await app.idle();

        expect(before).toEqual(estimatesOf(withEstimates()));
        expect(estimatesOf(app.fake.state.items)).toEqual(estimatesOf(withEstimates()));
      });

      it('brings back what someone else estimated just before the delete', async () => {
        const app = start(withEstimates());
        changeOnServer(app, data.reset.id, { estimate: { optimistic: 4, mostLikely: 6, pessimistic: 14 }, estimateVersion: 'e2' });
        app.queue.remove(data.login.id);
        await app.idle();
        app.queue.undoDelete(app.queue.getState().deletes[0].id);
        await app.idle();

        expect(app.fake.byName('Reset')?.estimate).toEqual({ optimistic: 4, mostLikely: 6, pessimistic: 14 });
      });

      it('brings back numbers that could not be stored, from a refused change and from open inputs', async () => {
        const app = start(withEstimates());
        app.fake.fail('estimate', { status: 409, code: 'ProjectBusy' });
        app.queue.estimate(data.form.id, texts('2', '3', '7'));
        await app.idle();
        app.queue.lastSeen.set(data.reset.id, data.reset);
        app.queue.setDraft('input', { kind: 'estimate', key: data.reset.id, texts: texts('4', '', '') });

        app.queue.remove(data.login.id);
        await app.idle();
        expect(app.queue.hasUnsavedText).toBe(false);
        app.queue.undoDelete(app.queue.getState().deletes[0].id);
        await app.idle();

        expect(app.status(data.form.id)).toMatchObject({ typedEstimate: texts('2', '3', '7'), estimateFailure: { reason: 'refused' } });
        expect(app.status(data.reset.id)).toMatchObject({
          typedEstimate: texts('4', '', ''),
          estimateFailure: { message: 'Enter the most likely and pessimistic effort too.' },
        });
      });

      it('copies the stored estimate of an item, not the numbers that could not be stored', async () => {
        const app = start(withEstimates());
        app.fake.fail('estimate', { status: 409, code: 'ProjectBusy' });
        app.queue.estimate(data.form.id, texts('2', '3', '7'));
        await app.idle();

        const copyKey = app.queue.duplicate(data.form.id) as string;
        await app.idle();

        expect(both(app, copyKey)).toEqual([estimated, estimated]);
        expect(app.status(copyKey)).toBeUndefined();
        expect(app.status(data.form.id)).toMatchObject({ typedEstimate: texts('2', '3', '7') });
      });
    });

    it('forgets inputs that were emptied when their item disappears', async () => {
      const app = start(data.items);
      app.queue.lastSeen.set(data.form.id, data.form);
      app.queue.setDraft('input', { kind: 'estimate', key: data.form.id, texts: texts('', '', ' ') });
      app.fake.state.items = app.fake.state.items.filter((item) => item.id !== data.form.id);
      await app.queue.refresh();

      expect(app.queue.isSettled).toBe(true);
      expect(app.screen()).not.toContain('Form');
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
      expect(app.notices[app.notices.length - 1]).toMatchObject({ tone: 'error', title: '“Report” was not moved' });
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

  describe('modules', () => {
    const names: Readonly<Record<string, string>> = { M1: 'Sign-in', M2: 'Payments' };

    /** Login with M1 at Form and M2 at Reset, and Report */
    function startWithModules(moduleIds: string[] = ['M1', 'M2']) {
      const items = data.items.map((item) => ({ ...item, moduleId: item === data.form ? 'M1' : item === data.reset ? 'M2' : null }));
      const app = start(items, () => moduleIds);
      const reload = vi.fn();
      app.queue.modules = { nameOf: (id) => names[id], reload };
      const own = (list: readonly WorkItem[]) => list.flatMap(({ name, moduleId }) => (moduleId === null ? [] : [`${name}: ${moduleId}`]));
      return {
        ...app,
        reload,
        moduleIds,
        /** The own modules on screen and on the server */
        modules: () => own(app.queue.view().items),
        storedModules: () => own(app.fake.state.items),
        last: () => app.notices[app.notices.length - 1],
      };
    }

    it('assigns an item at once, without a message', async () => {
      const app = startWithModules();
      app.queue.assign(data.report.id, 'M2');

      expect(app.modules()).toEqual(['Form: M1', 'Reset: M2', 'Report: M2']);
      expect(app.status(data.report.id)).toMatchObject({ isSaving: true });
      await app.idle();
      expect(app.storedModules()).toEqual(app.modules());
      expect(app.notices).toEqual([]);

      app.queue.assign(data.report.id, null);
      await app.idle();
      expect(app.storedModules()).toEqual(['Form: M1', 'Reset: M2']);
    });

    it('sends nothing for the module an item has already, nor for an item that follows another one', async () => {
      const app = startWithModules();
      app.queue.assign(data.form.id, 'M1');
      app.queue.assign(data.login.id, 'M1');
      app.queue.assign(data.form.id, 'M2');
      await app.idle();

      expect(app.actions()).toEqual(['assign']);
    });

    it('sends two assignments that wait as one, with the version from before them', async () => {
      const app = startWithModules();
      const release = app.fake.hold();
      app.queue.add(top, 'First');
      await waitFor(() => expect(app.actions()).toEqual(['add']));
      app.queue.assign(data.report.id, 'M1');
      app.queue.assign(data.report.id, 'M2');
      release();
      await app.idle();

      expect(app.actions()).toEqual(['add', 'assign']);
      expect(app.fake.state.sent[1].body).toEqual({ moduleId: 'M2', version: data.report.moduleVersion });
    });

    it('does not conflict with its own earlier assignment', async () => {
      const app = startWithModules();
      const release = app.fake.hold();
      app.queue.assign(data.report.id, 'M1');
      await waitFor(() => expect(app.actions()).toEqual(['assign']));
      app.queue.assign(data.report.id, 'M2');
      release();
      await app.idle();

      expect(app.actions()).toEqual(['assign', 'assign']);
      expect(app.storedModules()).toContain('Report: M2');
      expect(app.notices).toEqual([]);
    });

    it('assigns an item that is still being added, after it is stored', async () => {
      const app = startWithModules();
      const key = app.queue.add(top, 'New');
      app.queue.assign(key, 'M1');
      expect(app.modules()).toContain('New: M1');
      await app.idle();

      expect(app.actions()).toEqual(['add', 'assign']);
      expect(app.storedModules()).toContain('New: M1');
    });

    it('does not conflict with an edit of the same item, nor the other way round', async () => {
      const app = startWithModules();
      app.queue.rename(data.report.id, 'Summary', data.report.version);
      app.queue.assign(data.report.id, 'M1');
      app.queue.describe(data.report.id, 'Monthly', data.report.version);
      await app.idle();

      expect(app.queue.getState().operations).toEqual([]);
      expect(app.fake.find(data.report.id)).toMatchObject({ name: 'Summary', description: 'Monthly', moduleId: 'M1' });
    });

    it('takes an assignment back that someone else was faster with', async () => {
      const app = startWithModules();
      app.fake.byOther.assign('Report', 'M1');
      app.queue.assign(data.report.id, 'M2');
      await app.idle();

      expect(app.modules()).toContain('Report: M1');
      expect(app.last()).toMatchObject({
        tone: 'error',
        title: 'The module of “Report” was not changed',
        description: 'Someone else has changed the module meanwhile.',
      });
    });

    it('names the item that has the module by then', async () => {
      const app = startWithModules(['M1']);
      app.fake.byOther.assign('Login', 'M1');
      // The same version as before, so only the place refuses it
      app.fake.state.items = app.fake.state.items.map((item) => (item.id === data.form.id ? { ...item, moduleVersion: data.form.moduleVersion } : item));
      app.queue.assign(data.form.id, null);
      await app.idle();

      await waitFor(() => expect(app.last()).toMatchObject({ description: 'Its module now comes from “Login”.' }));
      expect(app.modules()).toEqual(['Login: M1']);
    });

    it('loads the modules again when the chosen one is gone', async () => {
      const app = startWithModules(['M1']);
      app.queue.assign(data.report.id, 'M2');
      await app.idle();

      expect(app.last()).toMatchObject({ description: 'This module no longer exists.' });
      expect(app.reload).toHaveBeenCalledOnce();
      expect(app.modules()).not.toContain('Report: M2');
    });

    it('says when a module was added for an item that did not get it, and tries again', async () => {
      const app = startWithModules();
      app.fake.fail('assign', { status: 409, code: 'ProjectBusy' });
      app.queue.assign(data.report.id, 'M1', 'Sign-in');
      await app.idle();
      expect(app.last()).toMatchObject({ tone: 'error', title: '“Sign-in” was added, but not assigned.' });

      app.last().retry?.();
      await app.idle();
      expect(app.storedModules()).toContain('Report: M1');
    });

    describe('of a branch', () => {
      it('takes the modules below away with a message, and brings all back with "Undo"', async () => {
        const app = startWithModules();
        app.queue.assign(data.login.id, 'M2');
        expect(app.modules()).toEqual(['Login: M2']);
        await app.idle();
        expect(app.storedModules()).toEqual(['Login: M2']);
        expect(app.last().title).toBe('2 items below now follow “Payments”.');

        app.last().undo?.();
        expect(app.modules()).toEqual(['Form: M1', 'Reset: M2']);
        await app.idle();
        expect(app.storedModules()).toEqual(['Form: M1', 'Reset: M2']);
        expect(app.notices).toHaveLength(1);
      });

      it('counts one item in the singular', async () => {
        const app = startWithModules();
        app.queue.assign(data.reset.id, null);
        app.queue.assign(data.login.id, 'M1');
        await app.idle();

        expect(app.last().title).toBe('1 item below now follows “Sign-in”.');
      });

      it('says how many items the undo skipped', async () => {
        const app = startWithModules(['M1', 'M2']);
        app.queue.assign(data.login.id, 'M1');
        await app.idle();
        app.moduleIds.splice(1);
        app.last().undo?.();
        await app.idle();

        expect(app.storedModules()).toEqual(['Form: M1']);
        expect(app.last().title).toBe('1 item was changed meanwhile and stays as it is.');
      });

      it('restores nothing when the branch got another module since', async () => {
        const app = startWithModules();
        app.queue.assign(data.login.id, 'M1');
        await app.idle();
        const { undo } = app.last();
        app.queue.assign(data.login.id, 'M2');
        await app.idle();
        undo?.();
        await app.idle();

        expect(app.modules()).toEqual(['Login: M2']);
        expect(app.last()).toMatchObject({ tone: 'error', title: 'The former modules were not restored' });
      });
    });

    describe('after a move', () => {
      it('says which module the item follows now, and that it counts in every variant after the way back', async () => {
        const app = startWithModules();
        app.queue.move(data.report.id, { areaId: area, parentWorkItemId: data.form.id }, null);
        await app.idle();
        expect(app.last()).toEqual({ tone: 'success', title: '“Report” now belongs to “Sign-in”.', description: undefined });

        app.queue.move(data.report.id, top, null);
        await app.idle();
        expect(app.last()).toMatchObject({ title: '“Report” now counts in every variant.' });
      });

      it('says nothing when the module stays', async () => {
        const app = startWithModules();
        app.queue.move(data.form.id, top, null);
        await app.idle();

        expect(app.notices).toEqual([]);
        expect(app.storedModules()).toContain('Form: M1');
      });

      it('brings the place and the lost modules back with "Undo"', async () => {
        const app = startWithModules();
        app.queue.assign(data.report.id, 'M2');
        app.queue.move(data.login.id, { areaId: area, parentWorkItemId: data.report.id }, null);
        expect(app.modules()).toEqual(['Report: M2']);
        await app.idle();
        expect(app.last()).toMatchObject({ title: '“Login” now belongs to “Payments”.', description: '2 items lost their own module.' });

        app.last().undo?.();
        expect(app.screen()).toEqual(['Login', '-Form', '-Reset', 'Report']);
        await app.idle();
        expect(app.stored()).toEqual(['Login', '-Form', '-Reset', 'Report']);
        expect(app.storedModules().sort()).toEqual(['Form: M1', 'Report: M2', 'Reset: M2']);
        expect(app.notices).toHaveLength(1);
      });

      it('brings back the module of the moved item itself, also when it stays the same', async () => {
        const app = startWithModules();
        app.queue.assign(data.report.id, 'M1');
        app.queue.move(data.form.id, { areaId: area, parentWorkItemId: data.report.id }, null);
        await app.idle();
        expect(app.last()).toMatchObject({ title: '1 item lost its own module.', description: undefined });

        app.last().undo?.();
        await app.idle();
        expect(app.stored()).toEqual(['Login', '-Form', '-Reset', 'Report']);
        expect(app.storedModules()).toContain('Form: M1');
      });

      it('restores nothing when the former place is gone', async () => {
        const app = startWithModules();
        app.queue.assign(data.report.id, 'M1');
        app.queue.move(data.reset.id, { areaId: area, parentWorkItemId: data.report.id }, null);
        await app.idle();
        const { undo } = app.last();
        app.queue.remove(data.login.id);
        await app.idle();
        undo?.();
        await app.idle();

        expect(app.actions()).not.toContain('restoreModules');
        expect(app.stored()).toEqual(['Report', '-Reset']);
        expect(app.modules()).toEqual(['Report: M1']);
        expect(app.last()).toMatchObject({ title: '“Reset” was not moved', description: 'It no longer exists, or its place is gone.' });
      });
    });

    it('copies own modules, and brings them back with the undo of a delete', async () => {
      const app = startWithModules();
      app.queue.duplicate(data.login.id);
      expect(app.modules()).toEqual(['Form: M1', 'Reset: M2', 'Form: M1', 'Reset: M2']);
      await app.idle();
      app.queue.remove(data.login.id);
      await app.idle();
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();

      expect(app.storedModules().sort()).toEqual(['Form: M1', 'Form: M1', 'Reset: M2', 'Reset: M2']);
      expect(app.last()).toMatchObject({ title: 'Restored “Login” and 2 items under it', description: undefined });
    });

    it('says when a restored item lost a module that is gone', async () => {
      const app = startWithModules();
      app.queue.remove(data.reset.id);
      await app.idle();
      app.moduleIds.splice(1);
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();

      expect(app.storedModules()).toEqual(['Form: M1']);
      expect(app.last()).toMatchObject({ description: 'Restored without its module, which no longer exists.' });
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
      await waitFor(() => expect(app.queue.getState().deletes[0]).toMatchObject({ state: 'ready', copy: expect.anything() as unknown }));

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

    it('stores unsaved text and numbers on retry after an undo, also ones with an unknown outcome', async () => {
      const app = start(data.items);
      app.fake.fail('rename', { status: 409, code: 'ProjectBusy' });
      app.fake.fail('estimate', 'offline', 'offline', 'offline');
      app.queue.rename(data.form.id, 'Better form', data.form.version);
      app.queue.estimate(data.form.id, { optimistic: '1', mostLikely: '2', pessimistic: '6' }, data.form.estimateVersion);
      await app.idle();
      app.queue.remove(data.login.id);
      await app.idle();
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();

      app.queue.retry(data.form.id, 'name');
      app.queue.retry(data.form.id, 'estimate');
      await app.idle();

      expect(app.fake.byName('Better form')?.estimate).toEqual({ optimistic: 1, mostLikely: 2, pessimistic: 6 });
      expect(app.queue.isSettled).toBe(true);
    });

    it('stores a name and a description that both got no answer, one retry after the other', async () => {
      const app = start(data.items);
      const { id, version } = data.report;
      app.fake.fail('rename', 'offline', 'offline', 'offline');
      app.fake.fail('describe', 'offline', 'offline', 'offline');
      app.queue.rename(id, 'Monthly report', version);
      app.queue.describe(id, 'As a PDF', version);
      await app.idle();
      app.queue.retry(id, 'name');
      await app.idle();
      app.queue.retry(id, 'description');
      await app.idle();

      expect(app.fake.byName('Monthly report')?.description).toBe('As a PDF');
      expect(app.queue.isSettled).toBe(true);
    });

    it('does not overwrite an estimate of someone else on retry after an undo', async () => {
      const app = start(data.items);
      const theirs = { optimistic: 4, mostLikely: 6, pessimistic: 14 };
      app.fake.state.items = app.fake.state.items.map((item) => (item.id === data.form.id ? { ...item, estimate: theirs, estimateVersion: 'e2' } : item));
      app.fake.fail('estimate', { status: 409, code: 'ProjectBusy' });
      app.queue.estimate(data.form.id, { optimistic: '1', mostLikely: '2', pessimistic: '6' }, data.form.estimateVersion);
      await app.idle();
      app.queue.remove(data.login.id);
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();

      app.queue.retry(data.form.id, 'estimate');
      await app.idle();

      expect(app.status(data.form.id)).toMatchObject({ estimateFailure: { reason: 'changed' } });
      expect(app.fake.byName('Form')?.estimate).toEqual(theirs);
    });

    it('keeps the entry with the reason when an undo is refused', async () => {
      const app = start(data.items);
      app.queue.remove(data.report.id);
      await app.idle();
      app.fake.fail('restore', { status: 404 });
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();

      expect(app.queue.getState().deletes).toHaveLength(1);
      expect(app.notices[app.notices.length - 1]).toMatchObject({ title: '“Report” was not restored', description: 'Its area no longer exists.' });
    });
  });

  describe('the end of the session', () => {
    it('waits, and continues with the same keys for the same person only', async () => {
      const app = start(data.items);
      holdSession(defaultCurrentUser.id);
      app.fake.fail('add', { status: 401 });
      app.queue.add(top, 'One');
      app.queue.add(top, 'Two');
      await waitFor(() => expect(app.queue['isRunning']).toBe(false));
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

    it('keeps an estimate until the same person is back', async () => {
      const app = start(data.items);
      holdSession(defaultCurrentUser.id);
      app.fake.fail('estimate', { status: 401 });
      app.queue.estimate(data.form.id, { optimistic: '1', mostLikely: '2', pessimistic: '6' });
      await waitFor(() => expect(app.queue['isRunning']).toBe(false));
      expect(app.fake.find(data.form.id)?.estimate).toBeNull();
      expect(app.queue.hasUnsavedText).toBe(true);

      server.use(currentUser());
      await checkSession();
      await app.idle();

      expect(app.fake.find(data.form.id)?.estimate).toEqual({ optimistic: 1, mostLikely: 2, pessimistic: 6 });
      expect(app.fake.state.sent[1]).toEqual(app.fake.state.sent[0]);
      app.stop();
    });
  });

  describe('whenStored', () => {
    it('resolves with the id of the server', async () => {
      const app = start(data.items);
      const key = app.queue.add(top, 'One');

      const id = await app.queue.whenStored(key);
      expect(id).toBe(app.fake.byName('One')?.id);
      await expect(app.queue.whenStored(data.login.id)).resolves.toBe(data.login.id);
    });

    it('fails with the reason when the item is refused, and when it is discarded', async () => {
      const app = start(data.items);
      app.fake.fail('add', { status: 400, code: 'WorkItemLimitReached' });
      const key = app.queue.add(top, 'One');

      await expect(app.queue.whenStored(key)).rejects.toThrow('A project can have at most 1,000 work items.');
      app.queue.discard(key, 'name');
      await expect(app.queue.whenStored(key)).rejects.toThrow('It was not stored.');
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

  describe('whenIdle', () => {
    it('waits for a delete, which settle does not', async () => {
      const app = start(data.items);
      const release = app.fake.hold();
      app.queue.remove(data.report.id);

      await expect(app.queue.settle(60_000)).resolves.toBe(true);
      await expect(app.queue.whenIdle(20)).resolves.toBe(false);
      const idle = app.queue.whenIdle(2000);
      release();
      await expect(idle).resolves.toBe(true);
      expect(app.stored()).not.toContain('Report');
    });

    it('waits for a move', async () => {
      const app = start(data.items);
      const release = app.fake.hold();
      app.queue.move(data.report.id, top, null);

      const idle = app.queue.whenIdle(2000);
      release();
      await expect(idle).resolves.toBe(true);
      expect(app.stored()[0]).toBe('Report');
    });

    it('waits for the other changes after one has failed, and says that not everything is stored', async () => {
      const app = start(data.items);
      app.fake.fail('add', { status: 400 });
      app.queue.add(top, 'One');
      app.queue.remove(data.report.id);

      await expect(app.queue.whenIdle(2000)).resolves.toBe(false);
      expect(app.stored()).not.toContain('Report');
      await expect(app.queue.whenIdle(60_000)).resolves.toBe(false);
    });

    it('is over at once when nothing can be sent', async () => {
      const app = start(data.items);
      app.queue.markProjectGone();
      app.queue.add(top, 'One');

      await expect(app.queue.whenIdle(60_000)).resolves.toBe(false);
    });

    it('is over at once in an ended session', async () => {
      const app = start(data.items);
      const release = holdSession(defaultCurrentUser.id);
      server.use(currentUser({ id: '0193f0a8-0000-7000-8000-000000000002' }));
      await checkSession();
      app.queue.add(top, 'One');

      await expect(app.queue.whenIdle(60_000)).resolves.toBe(false);
      release();
    });
  });
});
