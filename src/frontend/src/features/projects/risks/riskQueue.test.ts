import { waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { boundariesServer, boundary } from '@/test/boundariesServer';
import { currentUser, server } from '@/test/msw';
import { queueList } from '@/test/queueList';
import { risk, risksServer, type RisksServerOptions } from '@/test/risksServer';
import { workItem, workItemsServer } from '@/test/workItemsServer';
import { toRisks, type Boundary, type Risk, type WorkItem } from '../api';
import { BoundaryQueue } from '../boundaries/boundaryQueue';
import type { ChangeQueue, QueueNotice } from '../changes/changeQueue';
import { WorkItemQueue } from '../workItems/workItemQueue';
import { RiskQueue } from './riskQueue';

const projectId = '0193f0b6-0000-7000-8000-000000000001';
const planId = '0193f0f0-0000-7000-8000-0000000000a1';
const hostingId = '0193f0f0-0000-7000-8000-0000000000b1';

/** Every value a risk can have */
const complete = {
  description: 'Why',
  rating: { likelihood: 'possible', impact: 'major' },
  impactMh: 120.5,
  response: 'reduce',
  responseNote: 'How',
  workItemId: planId,
  boundaryId: hostingId,
} as const satisfies Partial<Risk>;

/** A queue on a fake server, with its list in a query cache. The shared behavior is tested with the boundaries */
function start(initial: readonly Risk[], options?: RisksServerOptions, fake = risksServer(initial, options)) {
  server.use(currentUser(), ...fake.handlers);
  const workItems = { currentIdOf: vi.fn((id: string) => id), refetch: vi.fn(), moduleSourceOf: vi.fn((id: string) => Promise.resolve(id === planId ? 'Plan' : undefined)) };
  const boundaries = { currentIdOf: vi.fn((id: string) => id), refetch: vi.fn() };
  const list = queueList(`${projectId}/risks`, initial, toRisks);
  const notices: QueueNotice[] = [];
  const queue = new RiskQueue({
    projectId,
    ...list.access,
    notify: (notice) => notices.push(notice),
    delays: [0, 0],
    workItems,
    boundaries,
  });

  const itemOf = (text: string) => {
    const found = queue.view().items.find((item) => item.text === text);
    if (!found) {
      throw new Error(`No risk "${text}" on screen.`);
    }
    return found;
  };
  return {
    fake,
    queue,
    workItems,
    boundaries,
    notices,
    itemOf,
    keyOf: (text: string) => itemOf(text).id,
    screen: () => queue.view().items.map((item) => item.text),
    idle: () => list.idle(queue),
    status: (key: string) => queue.view().statuses.get(key),
    lastNotice: () => notices[notices.length - 1],
  };
}

/** A risk without links */
const client = 'Client delays texts';

describe('RiskQueue', () => {
  let items: Risk[];
  beforeEach(() => {
    items = [risk('Bank is late', complete), risk('Client delays texts'), risk('Developer leaves')];
  });

  it('adds texts at the end, without any other value', async () => {
    const app = start(items);
    app.queue.add(undefined, ['Law changes', 'Prices rise']);
    expect(app.screen().slice(3)).toEqual(['Law changes', 'Prices rise']);
    await app.idle();

    expect(app.fake.texts()).toEqual(app.screen());
    expect(app.fake.state.sent.map(({ body }) => body)).toEqual([{ texts: ['Law changes', 'Prices rise'] }]);
    expect(app.itemOf('Law changes')).toMatchObject({ rating: null, impactMh: null, response: null, responseNote: '', workItemId: null, boundaryId: null });
  });

  it('changes text and description in a row without conflicts of its own, and keeps the other values', async () => {
    const app = start(items);
    const { id, version } = app.itemOf('Bank is late');
    app.queue.changeText(id, 'Bank answers late', version);
    app.queue.describe(id, 'They have one person', version);
    await app.idle();

    expect(app.queue.getState().operations).toEqual([]);
    expect(app.fake.find(id)).toMatchObject({ ...complete, text: 'Bank answers late', description: 'They have one person' });
    expect(app.itemOf('Bank answers late')).toEqual(app.fake.find(id));
  });

  it('conflicts with a change of someone else and keeps the text until the latest is loaded', async () => {
    const app = start(items);
    const { id, version } = app.itemOf('Developer leaves');
    app.fake.byOther.edit('Developer leaves', { text: 'Theirs' });
    app.queue.changeText(id, 'Mine', version);
    await app.idle();
    expect(app.status(id)?.textFailure).toMatchObject({ reason: 'changed' });

    await app.queue.loadLatest(id, 'text');
    expect(app.screen()).toContain('Theirs');
  });

  it('moves next to a neighbor, and goes back when the neighbor is gone', async () => {
    const app = start(items);
    app.queue.move(app.keyOf('Bank is late'), undefined, app.keyOf('Developer leaves'));
    expect(app.screen()).toEqual(['Client delays texts', 'Developer leaves', 'Bank is late']);
    await app.idle();
    expect(app.fake.texts()).toEqual(app.screen());

    app.fake.byOther.remove('Developer leaves');
    app.queue.move(app.keyOf('Client delays texts'), undefined, app.keyOf('Developer leaves'));
    await app.idle();
    expect(app.lastNotice()).toMatchObject({
      tone: 'error',
      title: '“Client delays texts” was not moved',
      description: 'Someone changed the place it was moved to.',
    });
    expect(app.screen()).toEqual(['Client delays texts', 'Bank is late']);
  });

  it('duplicates a risk with every value', async () => {
    const app = start(items);
    const copyKey = app.queue.duplicate(app.keyOf('Bank is late')) as string;
    app.queue.changeText(copyKey, 'Tax office is late', '');
    await app.idle();

    expect(app.fake.texts()).toEqual(['Bank is late', 'Tax office is late', 'Client delays texts', 'Developer leaves']);
    expect(app.fake.byText('Tax office is late')).toMatchObject(complete);
    expect(app.lastNotice()?.title).toBe('Duplicated “Bank is late”');
  });

  it('says why nothing was duplicated', async () => {
    const app = start(items);
    app.fake.fail('duplicate', { status: 400, code: 'RiskLimitReached' });
    app.queue.duplicate(app.keyOf('Bank is late'));
    await app.idle();
    expect(app.lastNotice()).toMatchObject({ title: '“Bank is late” was not duplicated', description: 'A project can have at most 500 risks.' });
    expect(app.screen()).toHaveLength(3);
  });

  it('deletes and restores a risk with every value, in its place', async () => {
    const app = start(items);
    app.queue.remove(app.keyOf('Bank is late'));
    app.queue.remove(app.keyOf('Client delays texts'));
    await app.idle();
    const [bank, texts] = app.queue.getState().deletes;
    app.queue.undoDelete(texts.id);
    app.queue.undoDelete(bank.id);
    await app.idle();

    expect(app.fake.texts()).toEqual(['Bank is late', 'Client delays texts', 'Developer leaves']);
    expect(app.screen()).toEqual(app.fake.texts());
    expect(app.fake.byText('Bank is late')).toMatchObject(complete);
    expect(app.itemOf('Bank is late')).toMatchObject(complete);
  });

  it.each([
    [[], [hostingId], 'Its work item no longer exists.', { workItemId: null, boundaryId: hostingId }],
    [[planId], [], 'Its boundary no longer exists.', { workItemId: planId, boundaryId: null }],
    [[], [], 'Its work item and boundary no longer exist.', { workItemId: null, boundaryId: null }],
  ])('says which links an undo could not bring back: %#', async (workItemIds, boundaryIds, message, links) => {
    const app = start(items, { workItemIds: () => workItemIds, boundaryIds: () => boundaryIds });
    app.queue.remove(app.keyOf('Bank is late'));
    await app.idle();
    app.queue.undoDelete(app.queue.getState().deletes[0].id);
    await app.idle();

    expect(app.lastNotice()?.description).toBe(message);
    expect(app.fake.byText('Bank is late')).toMatchObject({ ...complete, ...links });
    expect(app.itemOf('Bank is late')).toMatchObject(links);
  });

  it('keeps the text of a risk that someone else deleted, and saves it as a new one', async () => {
    const app = start(items);
    const { id, version } = app.itemOf('Bank is late');
    app.fake.byOther.remove('Bank is late');
    app.queue.changeText(id, 'Bank answers late', version);
    await app.idle();
    expect(app.status(id)).toMatchObject({ isGone: true, textFailure: { reason: 'missing', message: 'This risk was deleted by someone else.' } });

    app.queue.saveAsNew(id);
    await app.idle();
    expect(app.fake.texts()).toEqual(['Client delays texts', 'Developer leaves', 'Bank answers late']);
    // Every value the row showed, each as a change of its own
    expect(app.fake.byText('Bank answers late')).toMatchObject(complete);
    expect(app.fake.actions().slice(1)).toEqual(['add', 'describe', 'rate', 'impact', 'respond', 'note', 'linkWorkItem', 'linkBoundary']);
    expect(app.screen()).toEqual(app.fake.texts());
  });

  it('saves only its text as a new one when a risk had nothing else', async () => {
    const app = start(items);
    const { id, version } = app.itemOf('Developer leaves');
    app.fake.byOther.remove('Developer leaves');
    app.queue.changeText(id, 'Two leave', version);
    await app.idle();
    app.queue.saveAsNew(id);
    await app.idle();
    expect(app.fake.actions()).toEqual(['text', 'add']);
  });

  describe('choices', () => {
    const possible = { likelihood: 'possible', impact: 'major' } as const;
    const likely = { likelihood: 'likely', impact: 'minor' } as const;

    it.each([
      ['rate', 'rating', possible],
      ['respond', 'response', 'accept'],
      ['linkWorkItem', 'workItemId', planId],
      ['linkBoundary', 'boundaryId', hostingId],
    ] as const)('shows at once what %s changes, stores it and takes it away again', async (method, property, value) => {
      const app = start(items);
      const key = app.keyOf('Developer leaves');
      const choose = (chosen: typeof value | null) => (app.queue[method] as (id: string, next: typeof chosen) => void)(key, chosen);
      choose(value);
      expect(app.itemOf('Developer leaves')[property]).toEqual(value);
      await app.idle();
      expect(app.fake.find(key)?.[property]).toEqual(value);

      // The same one again changes nothing
      choose(typeof value === 'object' ? { ...value } : value);
      await app.idle();
      expect(app.fake.state.sent).toHaveLength(1);

      choose(null);
      await app.idle();
      expect(app.fake.find(key)?.[property]).toBeNull();
    });

    it('merges two quick picks that are not sent yet', async () => {
      const app = start(items);
      const [bank, texts] = [app.keyOf('Bank is late'), app.keyOf('Client delays texts')];
      const release = app.fake.hold();
      app.queue.describe(bank, 'First in the line', app.itemOf('Bank is late').version);
      app.queue.rate(texts, possible);
      app.queue.rate(texts, likely);
      release();
      await app.idle();

      expect(app.fake.actions()).toEqual(['describe', 'rate']);
      expect(app.fake.find(texts)?.rating).toEqual(likely);
    });

    it('does not conflict with other changes of the same risk made here', async () => {
      const app = start(items);
      const { id, version } = app.itemOf('Developer leaves');
      app.queue.describe(id, 'In May', version);
      app.queue.rate(id, possible);
      app.queue.setImpactMh(id, 12.5, version);
      app.queue.respond(id, 'accept');
      app.queue.noteResponse(id, 'Nothing to do', version);
      await app.idle();

      expect(app.queue.getState().operations).toEqual([]);
      expect(app.fake.find(id)).toMatchObject({ description: 'In May', rating: possible, impactMh: 12.5, response: 'accept', responseNote: 'Nothing to do' });
      expect(app.itemOf('Developer leaves')).toEqual(app.fake.find(id));
    });

    it('goes back when someone else changed the risk, and says so', async () => {
      const app = start(items);
      const key = app.keyOf('Bank is late');
      app.fake.byOther.edit('Bank is late', { rating: likely });
      app.queue.rate(key, { likelihood: 'rare', impact: 'severe' });
      await app.idle();

      expect(app.lastNotice()).toMatchObject({
        tone: 'error',
        title: 'The rating of “Bank is late” was not changed',
        description: 'Someone changed the risk. You see the latest version now.',
      });
      expect(app.itemOf('Bank is late').rating).toEqual(likely);
    });

    it.each([
      ['linkWorkItem', 'workItems', 'The work item of “Developer leaves” was not changed', 'The work item no longer exists.'],
      ['linkBoundary', 'boundaries', 'The boundary of “Developer leaves” was not changed', 'The boundary no longer exists.'],
    ] as const)('goes back when the entry of %s is gone, and loads the entries again', async (method, list, title, description) => {
      const app = start(items, { workItemIds: () => [], boundaryIds: () => [] });
      app.queue[method](app.keyOf('Developer leaves'), planId);
      await app.idle();

      expect(app.lastNotice()).toMatchObject({ title, description });
      expect(app.itemOf('Developer leaves')).toMatchObject({ workItemId: null, boundaryId: null });
      expect([app.workItems, app.boundaries].map(({ refetch }) => refetch.mock.calls.length)).toEqual(list === 'workItems' ? [1, 0] : [0, 1]);
    });
  });

  describe('the module', () => {
    it('is stored at once and shown while it is on its way', async () => {
      const app = start(items);
      const id = app.keyOf(client);
      app.queue.assign(id, 'M1');

      expect(app.itemOf(client).moduleId).toBe('M1');
      expect(app.status(id)).toMatchObject({ isSaving: true });
      await app.idle();
      expect(app.fake.find(id)?.moduleId).toBe('M1');
      expect(app.notices).toEqual([]);

      app.queue.assign(id, null);
      await app.idle();
      expect(app.fake.find(id)?.moduleId).toBeNull();
    });

    it('sends nothing for the one it has already, and two that wait as one', async () => {
      const app = start(items);
      const id = app.keyOf(client);
      const { moduleVersion, version } = app.itemOf(client);
      app.queue.assign(id, null);
      app.queue.describe(id, 'First in the line', version);
      app.queue.assign(id, 'M1');
      app.queue.assign(id, 'M2');
      await app.idle();

      expect(app.fake.actions()).toEqual(['describe', 'assign']);
      expect(app.fake.state.sent[1].body).toEqual({ moduleId: 'M2', version: moduleVersion });
    });

    it('conflicts neither with its own earlier assignment nor with an edit', async () => {
      const app = start(items);
      const id = app.keyOf(client);
      const { version } = app.itemOf(client);
      const release = app.fake.hold();
      app.queue.assign(id, 'M1');
      await waitFor(() => expect(app.fake.actions()).toEqual(['assign']));
      app.queue.changeText(id, 'Changed', version);
      app.queue.assign(id, 'M2');
      release();
      await app.idle();

      expect(app.queue.getState().operations).toEqual([]);
      expect(app.fake.find(id)).toMatchObject({ text: 'Changed', moduleId: 'M2' });
    });

    it('is given to a risk that is still being added', async () => {
      const app = start(items);
      const [key] = app.queue.add(undefined, ['New']);
      app.queue.assign(key, 'M1');
      await app.idle();

      expect(app.fake.byText('New').moduleId).toBe('M1');
    });

    it('goes back when someone else was faster', async () => {
      const app = start(items);
      app.fake.byOther.assign(client, 'M1');
      app.queue.assign(app.keyOf(client), 'M2');
      await app.idle();

      expect(app.itemOf(client).moduleId).toBe('M1');
      expect(app.lastNotice()).toMatchObject({
        tone: 'error',
        title: `The module of “${client}” was not changed`,
        description: 'Someone else has changed the module meanwhile.',
      });
    });

    it('goes back when it is gone, and loads the modules again', async () => {
      const app = start(items);
      app.queue.modules = { nameOf: () => undefined, reload: vi.fn() };
      app.fake.fail('assign', { status: 400, code: 'ModuleNotFound' });
      app.queue.assign(app.keyOf(client), 'M1');
      await app.idle();

      expect(app.itemOf(client).moduleId).toBeNull();
      expect(app.lastNotice().description).toBe('This module no longer exists.');
      expect(app.queue.modules.reload).toHaveBeenCalledOnce();
    });

    it('says when a module was added for a risk that did not get it, and tries again', async () => {
      const app = start(items);
      app.fake.fail('assign', { status: 409, code: 'ProjectBusy' });
      app.queue.assign(app.keyOf(client), 'M1', 'Sign-in');
      await app.idle();
      expect(app.lastNotice()).toMatchObject({ tone: 'error', title: '“Sign-in” was added, but not assigned.' });

      app.lastNotice().retry?.();
      await app.idle();
      expect(app.fake.byText(client).moduleId).toBe('M1');
    });

    it('is copied, deleted, restored and saved as new with the risk', async () => {
      const app = start(items);
      const id = app.keyOf(client);
      app.queue.assign(id, 'M1');
      await app.idle();
      const copyKey = app.queue.duplicate(id) as string;
      app.queue.remove(id);
      await app.idle();
      app.queue.assign(copyKey, 'M2');
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      // Before the undo is stored
      app.queue.assign(id, 'M3');
      await app.idle();
      expect(app.fake.state.items.filter((item) => item.text === client).map((item) => item.moduleId)).toEqual(['M3', 'M2']);

      app.fake.byOther.remove(client);
      app.queue.changeText(id, 'Changed', app.queue.view().items.find((item) => item.id === id)?.version);
      await app.idle();
      app.queue.saveAsNew(id);
      await app.idle();
      expect(app.fake.byText('Changed').moduleId).toBe('M3');
    });

    it('says which work item it follows by then', async () => {
      const app = start(items, { hasModule: () => true });
      app.queue.assign(app.keyOf('Bank is late'), 'M1');
      await app.idle();

      await waitFor(() => expect(app.lastNotice().description).toBe('Its module now comes from “Plan”.'));
      expect(app.itemOf('Bank is late').moduleId).toBeNull();
    });

    it('is lost by an undo when it is gone, like the links', async () => {
      const app = start([{ ...items[0], moduleId: 'M1' }], { moduleIds: () => [], workItemIds: () => [] });
      app.queue.remove(items[0].id);
      await app.idle();
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();

      expect(app.itemOf('Bank is late').moduleId).toBeNull();
      expect(app.lastNotice().description).toBe('Its work item no longer exists. Restored without its module, which no longer exists.');
    });
  });

  describe('typed values', () => {
    it('keeps an impact and a note that could not be stored until the retry', async () => {
      const app = start(items);
      const { id, version } = app.itemOf('Developer leaves');
      app.fake.fail('impact', 'offline', 'offline', 'offline');
      app.fake.fail('note', { status: 400 });
      app.queue.setImpactMh(id, 8, version);
      app.queue.noteResponse(id, 'Ask a friend', version);
      await app.idle();
      expect(app.status(id)).toMatchObject({ impactMhFailure: { reason: 'unknown' }, responseNoteFailure: { reason: 'refused' } });
      expect(app.itemOf('Developer leaves')).toMatchObject({ impactMh: 8, responseNote: 'Ask a friend' });

      app.queue.retry(id, 'impactMh');
      app.queue.retry(id, 'responseNote');
      await app.idle();
      expect(app.fake.find(id)).toMatchObject({ impactMh: 8, responseNote: 'Ask a friend' });
    });

    describe('after two typed values got no answer', () => {
      const offline = ['offline', 'offline', 'offline'] as const;

      async function startOffline() {
        const app = start(items);
        const { id, version } = app.itemOf('Developer leaves');
        app.fake.fail('impact', ...offline);
        app.fake.fail('note', ...offline);
        app.queue.setImpactMh(id, 8, version);
        app.queue.noteResponse(id, 'Ask a friend', version);
        await app.idle();
        return { ...app, id };
      }

      it('stores both, although the first one gives the risk a new version', async () => {
        const app = await startOffline();
        app.queue.retry(app.id, 'impactMh');
        await app.idle();
        app.queue.retry(app.id, 'responseNote');
        await app.idle();

        expect(app.queue.getState().operations).toEqual([]);
        expect(app.fake.find(app.id)).toMatchObject({ impactMh: 8, responseNote: 'Ask a friend' });
      });

      it('still conflicts when someone else changed the risk between them', async () => {
        const app = await startOffline();
        app.queue.retry(app.id, 'impactMh');
        await app.idle();
        app.fake.byOther.edit('Developer leaves', { responseNote: 'Theirs' });
        app.queue.retry(app.id, 'responseNote');
        await app.idle();

        expect(app.status(app.id)?.responseNoteFailure).toMatchObject({ reason: 'changed' });
        expect(app.fake.find(app.id)?.responseNote).toBe('Theirs');
      });
    });

    it('keeps a typed impact of a risk that someone else deleted, also one that was not handed over yet', async () => {
      const app = start(items);
      const item = app.itemOf('Developer leaves');
      app.queue.lastSeen.set(item.id, item);
      app.queue.setDraft('impactMh', { kind: 'impactMh', key: item.id, text: '12,5', baseVersion: item.version });
      app.queue.setDraft('responseNote', { kind: 'responseNote', key: item.id, text: 'Ask a friend', baseVersion: item.version });
      app.fake.byOther.remove('Developer leaves');
      await app.queue.refresh();

      expect(app.status(item.id)).toMatchObject({ isGone: true, impactMhFailure: { reason: 'missing' }, responseNoteFailure: { reason: 'missing' } });
      expect(app.itemOf('Developer leaves')).toMatchObject({ impactMh: 12.5, responseNote: 'Ask a friend' });
    });

    it('conflicts on retry after an undo when someone else changed the impact before the delete', async () => {
      const app = start(items);
      const { id, version } = app.itemOf('Bank is late');
      app.fake.fail('note', { status: 400 });
      app.queue.noteResponse(id, 'Mine', version);
      await app.idle();
      app.fake.byOther.edit('Bank is late', { impactMh: 7 });
      app.queue.remove(id);
      await app.idle();
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();
      app.queue.retry(id, 'responseNote');
      await app.idle();
      expect(app.status(id)?.responseNoteFailure).toMatchObject({ reason: 'changed' });
    });
  });
});

describe.each(['work item', 'boundary'] as const)('a risk and its %s, both deleted', (kind) => {
  const areaId = '0193f0d0-0000-7000-8000-0000000000a1';

  /** The two queues as `RisksProvider` connects them */
  function startLinked() {
    const isWorkItem = kind === 'work item';
    const plan = workItem('Plan', areaId);
    const hosting = boundary('assumption', 'Hosting stays');
    const property = isWorkItem ? 'workItemId' : 'boundaryId';
    const linked = risk('Bank is late', { [property]: isWorkItem ? plan.id : hosting.id });
    const servers: { workItems?: ReturnType<typeof workItemsServer>; boundaries?: ReturnType<typeof boundariesServer> } = {};
    const risks = risksServer([linked], {
      workItemIds: () => servers.workItems?.state.items.map(({ id }) => id) ?? [],
      boundaryIds: () => servers.boundaries?.state.items.map(({ id }) => id) ?? [],
    });
    const workItems = (servers.workItems = workItemsServer([plan], risks));
    const boundaries = (servers.boundaries = boundariesServer([hosting], undefined, risks));
    const app = start([linked], undefined, risks);
    server.use(...workItems.handlers, ...boundaries.handlers);

    let storedItems: readonly WorkItem[] = [plan];
    let storedBoundaries: readonly Boundary[] = [hosting];
    const shared = { projectId, cancelRefetch: () => Promise.resolve(), notify: vi.fn(), delays: [0, 0] };
    const workItemQueue = new WorkItemQueue({
      ...shared,
      read: () => storedItems,
      write: (next) => void (storedItems = next),
      refetch: () => Promise.resolve((storedItems = workItems.state.items)),
    });
    const boundaryQueue = new BoundaryQueue({
      ...shared,
      read: () => storedBoundaries,
      write: (next) => void (storedBoundaries = next),
      refetch: () => Promise.resolve((storedBoundaries = boundaries.state.items)),
      refetchDocuments: vi.fn(),
    });
    const reload = vi.fn(() => void app.queue.refresh());
    workItemQueue.linkedFrom = boundaryQueue.linkedFrom = { currentIdOf: (id) => app.queue.currentIdOf(id), reload };
    app.workItems.currentIdOf.mockImplementation((id) => workItemQueue.currentIdOf(id));
    app.boundaries.currentIdOf.mockImplementation((id) => boundaryQueue.currentIdOf(id));

    const entries: ChangeQueue<never> = (isWorkItem ? workItemQueue : boundaryQueue) as unknown as ChangeQueue<never>;
    const idle = (queue: Pick<ChangeQueue<never>, 'isSettled'>) => waitFor(() => expect(queue.isSettled && !(queue as RiskQueue)['isRunning']).toBe(true));
    const steps = {
      deleteRisk: () => app.queue.remove(linked.id),
      deleteEntry: () => (isWorkItem ? workItemQueue.remove(plan.id) : boundaryQueue.remove(hosting.id)),
      undoRisk: () => app.queue.undoDelete(app.queue.getState().deletes[0].id),
      undoEntry: () => entries.undoDelete((entries.getState().deletes as readonly { id: string }[])[0].id),
    };
    return {
      risks,
      reload,
      run: async (...names: (keyof typeof steps)[]) => {
        for (const name of names) {
          steps[name]();
          await idle(app.queue);
          await idle(entries);
        }
      },
      /** The entry the stored risk is linked to, by name */
      linkedTo: () => {
        const id = risks.byText('Bank is late')[property];
        return id && (isWorkItem ? workItems.find(id)?.name : boundaries.find(id)?.text);
      },
      name: isWorkItem ? 'Plan' : 'Hosting stays',
    };
  }

  it('loses the link with the entry and gets it back with the undo', async () => {
    const app = startLinked();
    await app.run('deleteEntry');
    expect(app.linkedTo()).toBeNull();
    expect(app.reload).toHaveBeenCalledTimes(1);
    await app.run('undoEntry');
    expect(app.linkedTo()).toBe(app.name);
    expect(app.reload).toHaveBeenCalledTimes(2);
  });

  it.each([
    [['deleteEntry', 'deleteRisk', 'undoRisk', 'undoEntry'], true],
    [['deleteRisk', 'deleteEntry', 'undoEntry', 'undoRisk'], true],
    // The one that comes back first had already lost the link, and the other one is not there (R-06)
    [['deleteEntry', 'deleteRisk', 'undoEntry', 'undoRisk'], false],
    [['deleteRisk', 'deleteEntry', 'undoRisk', 'undoEntry'], false],
  ] as const)('after %j, the link is there: %s', async (steps, isLinked) => {
    const app = startLinked();
    await app.run(...steps);
    expect(app.linkedTo()).toBe(isLinked ? app.name : null);
  });

  it('keeps the link through a second round, when both have new ids already', async () => {
    const app = startLinked();
    await app.run('deleteEntry', 'deleteRisk', 'undoRisk', 'undoEntry', 'deleteRisk', 'deleteEntry', 'undoEntry', 'undoRisk');
    expect(app.linkedTo()).toBe(app.name);
  });
});
