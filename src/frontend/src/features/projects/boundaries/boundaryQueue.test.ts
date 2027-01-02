import { waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { boundariesServer, boundary } from '@/test/boundariesServer';
import { currentUser, server } from '@/test/msw';
import { queueList } from '@/test/queueList';
import { toBoundaries, type Boundary, type BoundaryType } from '../api';
import type { QueueNotice } from '../changes/changeQueue';
import { BoundaryQueue } from './boundaryQueue';

const projectId = '0193f0b6-0000-7000-8000-000000000001';
const brief = '0193f0f0-0000-7000-8000-0000000000b1';
const tooLong = 'x'.repeat(501);

/** A queue on a fake server, with its list in a query cache */
function start(initial: readonly Boundary[], documentIds: string[] = [brief], moduleIds?: () => readonly string[]) {
  const fake = boundariesServer(initial, () => documentIds, undefined, moduleIds);
  server.use(currentUser(), ...fake.handlers);
  const list = queueList(`${projectId}/boundaries`, initial, toBoundaries);
  const notices: QueueNotice[] = [];
  const refetchDocuments = vi.fn();
  const queue = new BoundaryQueue({
    projectId,
    ...list.access,
    refetchDocuments,
    notify: (notice) => notices.push(notice),
    delays: [0, 0],
  });

  const itemOf = (text: string) => {
    const found = queue.view().items.find((item) => item.text === text);
    if (!found) {
      throw new Error(`No boundary "${text}" on screen.`);
    }
    return found;
  };
  return {
    fake,
    queue,
    notices,
    refetchDocuments,
    itemOf,
    keyOf: (text: string) => itemOf(text).id,
    screen: (type: BoundaryType = 'constraint') =>
      queue
        .view()
        .items.filter((item) => item.type === type)
        .map((item) => item.text),
    idle: () => list.idle(queue),
    status: (key: string) => queue.view().statuses.get(key),
    lastNotice: () => notices[notices.length - 1],
  };
}

const sample = () => [
  boundary('constraint', 'EU hosting', { description: 'Law', sourceDocumentId: brief }),
  boundary('constraint', 'Two languages'),
  boundary('constraint', 'Fixed price'),
  boundary('assumption', 'Texts supplied'),
  boundary('assumption', 'One currency'),
];

/** The last one of its group */
const price = 'Fixed price';

describe('BoundaryQueue', () => {
  let items: Boundary[];
  beforeEach(() => {
    items = sample();
  });

  describe('adding', () => {
    it('shows texts at once and stores each request in order', async () => {
      const app = start(items);

      app.queue.add('exclusion', ['SEO']);
      app.queue.add('exclusion', ['Migration', 'Training']);

      expect(app.screen('exclusion')).toEqual(['SEO', 'Migration', 'Training']);
      await app.idle();
      expect(app.fake.texts('exclusion')).toEqual(['SEO', 'Migration', 'Training']);
      expect(app.fake.state.sent.map(({ body }) => body)).toEqual([
        { type: 'exclusion', texts: ['SEO'] },
        { type: 'exclusion', texts: ['Migration', 'Training'] },
      ]);
    });

    it('keeps the key of every row once it is stored', async () => {
      const app = start(items);
      const keys = app.queue.add('exclusion', ['SEO', 'Training']);
      expect(keys.map((key) => app.status(key))).toMatchObject([{ isNew: true, isSaving: true }, { isNew: true, isSaving: true }]);

      await app.idle();

      expect(['SEO', 'Training'].map(app.keyOf)).toEqual(keys);
      expect(keys.map((key) => app.queue.idOf(key))).toEqual([app.fake.byText('SEO').id, app.fake.byText('Training').id]);
      expect(keys.map(app.status)).toEqual([undefined, undefined]);
    });

    it('splits a refused list into one row per text', async () => {
      const app = start(items);
      app.fake.fail('add', { status: 409, code: 'ProjectBusy' });
      const [first, second] = app.queue.add('exclusion', ['SEO', 'Training']);
      await app.idle();

      expect([first, second].map((key) => app.status(key))).toMatchObject([
        { isNew: true, textFailure: { reason: 'refused' } },
        { isNew: true, textFailure: { reason: 'refused' } },
      ]);
      expect(app.status(first)?.uncertain).toBeUndefined();

      app.queue.discard(first, 'text');
      app.queue.retry(second, 'text');
      await app.idle();
      expect(app.screen('exclusion')).toEqual(['Training']);
      expect(app.fake.texts('exclusion')).toEqual(['Training']);
    });

    it('stores a list once when an answer is lost', async () => {
      const app = start(items);
      app.fake.fail('add', 'lost');
      app.queue.add('exclusion', ['SEO', 'Training']);
      await app.idle();

      expect(app.fake.actions()).toEqual(['add', 'add']);
      expect(app.fake.texts('exclusion')).toEqual(['SEO', 'Training']);
      expect(app.notices).toEqual([]);
    });

    it('keeps a list together while its outcome is unknown, and repeats it unchanged', async () => {
      const app = start(items);
      app.fake.fail('add', 'lost', 'offline', 'offline');
      const [first, second] = app.queue.add('exclusion', ['SEO', 'Training']);
      await app.idle();

      expect(app.status(first)).toMatchObject({ textFailure: { reason: 'unknown' }, uncertain: { count: 2, isLast: false } });
      expect(app.status(second)).toMatchObject({ uncertain: { count: 2, isLast: true } });

      app.queue.retry(second, 'text');
      await app.idle();
      expect(app.fake.texts('exclusion')).toEqual(['SEO', 'Training']);
      expect(new Set(app.fake.state.sent.map(({ key }) => key)).size).toBe(1);
    });

    it('sends an edited text of an uncertain list only after the list itself', async () => {
      const app = start(items);
      app.fake.fail('add', 'offline', 'offline', 'offline');
      const [first] = app.queue.add('exclusion', ['SEO', 'Training']);
      await app.idle();

      app.queue.changeText(first, 'No SEO');
      await app.idle();

      expect(app.fake.actions().slice(3)).toEqual(['add', 'text']);
      expect(app.fake.texts('exclusion')).toEqual(['No SEO', 'Training']);
    });

    it('changes one row of a list before it is sent', async () => {
      const app = start(items);
      const release = app.fake.hold();
      app.queue.add('constraint', ['Blocks']);
      const [first] = app.queue.add('exclusion', ['SEO', 'Training']);

      app.queue.changeText(first, 'No SEO');
      expect(app.screen('exclusion')).toEqual(['No SEO', 'Training']);
      release();
      await app.idle();

      expect(app.fake.actions()).toEqual(['add', 'add']);
      expect(app.fake.texts('exclusion')).toEqual(['No SEO', 'Training']);
    });

    it('does not send a text that is too long, and stores it at the end once it is shortened', async () => {
      const app = start(items);
      const [, long] = app.queue.add('exclusion', ['SEO', tooLong, 'Training']);

      expect(app.screen('exclusion')).toEqual(['SEO', 'Training', tooLong]);
      expect(app.lastNotice()).toMatchObject({ tone: 'error', title: 'Not saved' });
      await app.idle();
      expect(app.fake.texts('exclusion')).toEqual(['SEO', 'Training']);
      app.queue.retry(long, 'text');
      expect(app.status(long)?.textFailure).toBeDefined();

      app.queue.add('exclusion', ['Printing']);
      expect(app.screen('exclusion')).toEqual(['SEO', 'Training', 'Printing', tooLong]);
      app.queue.changeText(long, 'Short');
      await app.idle();
      expect(app.fake.texts('exclusion')).toEqual(['SEO', 'Training', 'Printing', 'Short']);
      expect(app.screen('exclusion')).toEqual(app.fake.texts('exclusion'));
    });
  });

  describe('changing the content', () => {
    it('changes text, description and source in a row without conflicts of its own', async () => {
      const app = start(items);
      const { id, version } = app.itemOf('Two languages');

      app.queue.changeText(id, 'Three languages', version);
      app.queue.describe(id, 'Czech, English, German', version);
      app.queue.setSource(id, brief);
      await app.idle();

      expect(app.queue.getState().operations).toEqual([]);
      expect(app.fake.find(id)).toMatchObject({ text: 'Three languages', description: 'Czech, English, German', sourceDocumentId: brief });
      expect(app.itemOf('Three languages')).toEqual(app.fake.find(id));
    });

    it('conflicts with a change of someone else and keeps the text until the latest is loaded', async () => {
      const app = start(items);
      const { id, version } = app.itemOf('Two languages');
      app.fake.byOther.edit('Two languages', { text: 'Theirs' });

      app.queue.changeText(id, 'Mine', version);
      await app.idle();
      expect(app.status(id)?.textFailure).toMatchObject({ reason: 'changed' });
      expect(app.screen()).toContain('Mine');

      await app.queue.loadLatest(id, 'text');
      expect(app.screen()).toContain('Theirs');
    });

    it('stores a text that was edited while someone else moved the boundary', async () => {
      const app = start(items);
      const { id, version } = app.itemOf('Two languages');
      app.fake.byOther.changeType('Two languages', 'exclusion');

      app.queue.changeText(id, 'Three languages', version);
      await app.idle();

      expect(app.queue.getState().operations).toEqual([]);
      expect(app.screen('exclusion')).toEqual(['Three languages']);
    });

    it('keeps text and description of a boundary that someone else deleted, and saves all of it as a new one', async () => {
      const app = start(items);
      const { id, version } = app.itemOf('EU hosting');
      app.fake.byOther.remove('EU hosting');

      app.queue.changeText(id, 'Hosting in the EU', version);
      await app.idle();
      expect(app.status(id)).toMatchObject({ isGone: true, textFailure: { reason: 'missing' } });

      app.queue.saveAsNew(id);
      await app.idle();
      expect(app.fake.texts('constraint')).toEqual(['Two languages', 'Fixed price', 'Hosting in the EU']);
      expect(app.fake.byText('Hosting in the EU')).toMatchObject({ description: 'Law', sourceDocumentId: brief });
      expect(app.fake.actions().slice(1)).toEqual(['add', 'describe', 'source']);
      expect(app.screen()).toEqual(app.fake.texts('constraint'));
    });

    it('saves a deleted boundary again without a source that is gone', async () => {
      const app = start(items, []);
      const { id, version } = app.itemOf('EU hosting');
      app.fake.byOther.remove('EU hosting');
      app.queue.changeText(id, 'Hosting', version);
      await app.idle();

      app.queue.saveAsNew(id);
      await app.idle();

      expect(app.fake.byText('Hosting')).toMatchObject({ description: 'Law', sourceDocumentId: null });
      expect(app.itemOf('Hosting').sourceDocumentId).toBeNull();
    });

    it('turns typed text into a failed change when the boundary is gone', async () => {
      const app = start(items);
      const item = app.itemOf('Two languages');
      app.queue.lastSeen.set(item.id, item);
      app.queue.setDraft('text', { kind: 'text', key: item.id, text: 'Three', baseVersion: item.version });
      app.fake.byOther.remove('Two languages');
      await app.queue.refresh();

      expect(app.queue.getState().drafts.size).toBe(0);
      expect(app.status(item.id)).toMatchObject({ isGone: true });
      expect(app.screen()).toContain('Three');
    });
  });

  describe('the source', () => {
    it('sets, replaces and removes it, and ignores the same choice', async () => {
      const app = start(items);
      const { id } = app.itemOf('Two languages');

      app.queue.setSource(id, null);
      app.queue.setSource(id, brief);
      expect(app.itemOf('Two languages').sourceDocumentId).toBe(brief);
      await app.idle();
      app.queue.setSource(id, null);
      await app.idle();

      expect(app.fake.state.sent.map(({ body }) => (body as { sourceDocumentId: string | null }).sourceDocumentId)).toEqual([brief, null]);
      expect(app.fake.find(id)?.sourceDocumentId).toBeNull();
    });

    it('takes a refused document back and loads the documents again', async () => {
      const app = start(items, []);
      const { id } = app.itemOf('Two languages');

      app.queue.setSource(id, 'gone');
      await app.idle();

      expect(app.itemOf('Two languages').sourceDocumentId).toBeNull();
      expect(app.lastNotice()).toEqual({
        tone: 'error',
        title: 'The source of “Two languages” was not changed',
        description: 'The document no longer exists.',
      });
      expect(app.refetchDocuments).toHaveBeenCalledOnce();
    });

    it('shows the latest version when someone changed the boundary', async () => {
      const app = start(items);
      const { id } = app.itemOf('Two languages');
      app.fake.byOther.edit('Two languages', { text: 'Theirs' });

      app.queue.setSource(id, brief);
      await app.idle();

      expect(app.itemOf('Theirs').sourceDocumentId).toBeNull();
      expect(app.lastNotice()?.description).toBe('Someone changed the boundary. You see the latest version now.');
      expect(app.refetchDocuments).not.toHaveBeenCalled();
    });
  });

  describe('the module', () => {
    it('is stored at once and shown while it is on its way', async () => {
      const app = start(items);
      const id = app.keyOf(price);
      app.queue.assign(id, 'M1');

      expect(app.itemOf(price).moduleId).toBe('M1');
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
      const id = app.keyOf(price);
      const { moduleVersion, version } = app.itemOf(price);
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
      const id = app.keyOf(price);
      const { version } = app.itemOf(price);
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

    it('is given to a boundary that is still being added', async () => {
      const app = start(items);
      const [key] = app.queue.add('constraint', ['New']);
      app.queue.assign(key, 'M1');
      await app.idle();

      expect(app.fake.byText('New').moduleId).toBe('M1');
    });

    it('goes back when someone else was faster', async () => {
      const app = start(items);
      app.fake.byOther.assign(price, 'M1');
      app.queue.assign(app.keyOf(price), 'M2');
      await app.idle();

      expect(app.itemOf(price).moduleId).toBe('M1');
      expect(app.lastNotice()).toMatchObject({
        tone: 'error',
        title: `The module of “${price}” was not changed`,
        description: 'Someone else has changed the module meanwhile.',
      });
    });

    it('goes back when it is gone, and loads the modules again', async () => {
      const app = start(items);
      app.queue.modules = { nameOf: () => undefined, reload: vi.fn() };
      app.fake.fail('assign', { status: 400, code: 'ModuleNotFound' });
      app.queue.assign(app.keyOf(price), 'M1');
      await app.idle();

      expect(app.itemOf(price).moduleId).toBeNull();
      expect(app.lastNotice().description).toBe('This module no longer exists.');
      expect(app.queue.modules.reload).toHaveBeenCalledOnce();
    });

    it('says when a module was added for a boundary that did not get it, and tries again', async () => {
      const app = start(items);
      app.fake.fail('assign', { status: 409, code: 'ProjectBusy' });
      app.queue.assign(app.keyOf(price), 'M1', 'Sign-in');
      await app.idle();
      expect(app.lastNotice()).toMatchObject({ tone: 'error', title: '“Sign-in” was added, but not assigned.' });

      app.lastNotice().retry?.();
      await app.idle();
      expect(app.fake.byText(price).moduleId).toBe('M1');
    });

    it('is copied, deleted, restored and saved as new with the boundary', async () => {
      const app = start(items);
      const id = app.keyOf(price);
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
      expect(app.fake.state.items.filter((item) => item.text === price).map((item) => item.moduleId)).toEqual(['M3', 'M2']);

      app.fake.byOther.remove(price);
      app.queue.changeText(id, 'Changed', app.queue.view().items.find((item) => item.id === id)?.version);
      await app.idle();
      app.queue.saveAsNew(id);
      await app.idle();
      expect(app.fake.byText('Changed').moduleId).toBe('M3');
    });

    it('is lost by an undo when it is gone', async () => {
      const app = start([{ ...items[0], moduleId: 'M1', sourceDocumentId: null }], [], () => []);
      app.queue.remove(items[0].id);
      await app.idle();
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();

      expect(app.itemOf(items[0].text).moduleId).toBeNull();
      expect(app.lastNotice().description).toBe('Restored without its module, which no longer exists.');
    });
  });

  describe('moving', () => {
    it('moves next to a neighbor and asks to show the row', async () => {
      const app = start(items);
      const id = app.keyOf('Fixed price');

      app.queue.move(id, 'assumption', app.keyOf('Texts supplied'));

      expect(app.screen('assumption')).toEqual(['Texts supplied', 'Fixed price', 'One currency']);
      expect(app.queue.getState().reveal).toMatchObject({ key: id, target: 'handle' });
      await app.idle();
      expect(app.fake.texts('assumption')).toEqual(['Texts supplied', 'Fixed price', 'One currency']);
      expect(app.notices).toEqual([]);
    });

    it('goes back when the neighbor left the group', async () => {
      const app = start(items);
      app.fake.byOther.changeType('Texts supplied', 'exclusion');

      app.queue.move(app.keyOf('Fixed price'), 'assumption', app.keyOf('Texts supplied'));
      await app.idle();

      expect(app.screen()).toEqual(['EU hosting', 'Two languages', 'Fixed price']);
      expect(app.screen('exclusion')).toEqual(['Texts supplied']);
      expect(app.lastNotice()).toMatchObject({ tone: 'error', title: '“Fixed price” was not moved' });
      expect(app.lastNotice()?.key).toBeUndefined();
    });

    it('moves many from the menu to the end of a group, with everything they have', async () => {
      const app = start(items);

      app.queue.changeType(app.keyOf('Texts supplied'), 'constraint');
      app.queue.changeType(app.keyOf('One currency'), 'constraint');
      app.queue.changeType(app.keyOf('EU hosting'), 'exclusion');

      expect(app.notices.map(({ title, description, key }) => [title, description, key])).toEqual([
        ['Moved to Constraints', '“Texts supplied”', 'move'],
        ['Moved to Constraints', '“One currency”', 'move'],
        ['Moved to Exclusions', '“EU hosting”', 'move'],
      ]);
      expect(app.queue.getState().reveal).toBeUndefined();
      await app.idle();
      expect(app.fake.texts('constraint')).toEqual(['Two languages', 'Fixed price', 'Texts supplied', 'One currency']);
      expect(app.fake.byText('EU hosting')).toMatchObject({ type: 'exclusion', description: 'Law', sourceDocumentId: brief });
      expect(app.screen()).toEqual(app.fake.texts('constraint'));
    });

    it('replaces the message of a menu move that fails, but not the one of a later move', async () => {
      const app = start(items);
      app.fake.fail('type', { status: 409, code: 'ProjectBusy' });
      app.queue.changeType(app.keyOf('Texts supplied'), 'constraint');
      await app.idle();
      expect(app.lastNotice()).toMatchObject({ tone: 'error', title: '“Texts supplied” was not moved', key: 'move' });
      expect(app.screen('assumption')).toEqual(['Texts supplied', 'One currency']);

      app.fake.fail('type', { status: 409, code: 'ProjectBusy' });
      app.queue.changeType(app.keyOf('Texts supplied'), 'constraint');
      app.queue.changeType(app.keyOf('One currency'), 'constraint');
      await app.idle();
      const failure = app.notices.filter(({ tone }) => tone === 'error').pop();
      expect(failure).toMatchObject({ title: '“Texts supplied” was not moved' });
      expect(failure?.key).toBeUndefined();
    });

    it('stores a text typed before a move and one after it', async () => {
      const app = start(items);
      const { id, version } = app.itemOf('Texts supplied');

      app.queue.changeText(id, 'Texts come', version);
      app.queue.changeType(id, 'constraint');
      app.queue.changeText(id, 'Texts come in May', version);
      await app.idle();

      expect(app.queue.getState().operations).toEqual([]);
      expect(app.fake.byText('Texts come in May').type).toBe('constraint');
    });
  });

  describe('duplicating', () => {
    const limit = { status: 400, code: 'BoundaryLimitReached' };
    const noCopy = { reason: 'missing', message: 'The copy could not be made.' };

    it('copies everything after the original, once, and a text typed for the copy follows', async () => {
      const app = start(items);
      const release = app.fake.hold();
      const original = app.keyOf('EU hosting');
      const copyKey = app.queue.duplicate(original) as string;
      expect(app.queue.duplicate(original)).toBeUndefined();
      expect(app.status(original)).toMatchObject({ isDuplicating: true, isNew: false });
      expect(app.status(copyKey)).toMatchObject({ isNew: true, isSaving: true });
      expect(app.queue.getState().reveal).toMatchObject({ key: copyKey, target: 'text' });

      app.queue.changeText(copyKey, 'EU backups', '');
      expect(app.screen()).toEqual(['EU hosting', 'EU backups', 'Two languages', 'Fixed price']);
      release();
      await app.idle();

      expect(app.fake.texts('constraint')).toEqual(app.screen());
      expect(app.fake.byText('EU backups')).toMatchObject({ description: 'Law', sourceDocumentId: brief });
      expect(app.itemOf('EU backups').id).toBe(copyKey);
      expect(app.fake.actions()).toEqual(['duplicate', 'text']);
      expect(app.notices).toEqual([expect.objectContaining({ tone: 'success', title: 'Duplicated “EU hosting”' })]);

      // Once it is stored, another one can follow
      app.queue.duplicate(original);
      await app.idle();
      expect(app.fake.texts('constraint')).toEqual(['EU hosting', 'EU hosting', 'EU backups', 'Two languages', 'Fixed price']);
    });

    it('makes one copy when an answer is lost', async () => {
      const app = start(items);
      app.fake.fail('duplicate', 'lost');
      app.queue.duplicate(app.keyOf('Two languages'));
      await app.idle();

      expect(app.fake.texts('constraint')).toEqual(['EU hosting', 'Two languages', 'Two languages', 'Fixed price']);
      expect(app.screen()).toEqual(app.fake.texts('constraint'));
      expect(app.fake.actions()).toEqual(['duplicate', 'duplicate']);
      expect(new Set(app.fake.state.sent.map(({ key }) => key)).size).toBe(1);
    });

    it.each([
      ['the limit', limit, 'A project can have at most 500 boundaries.'],
      ['a deleted original', { status: 404 }, 'It no longer exists.'],
      ['a busy list', { status: 409, code: 'ProjectBusy' }, 'Others are changing this project right now. Nothing was changed, please try again.'],
    ])('takes the copy back because of %s, and replaces its message', async (_, fault, description) => {
      const app = start(items);
      app.fake.fail('duplicate', fault);
      app.queue.duplicate(app.keyOf('Two languages'));
      expect(app.screen()).toHaveLength(4);
      await app.idle();

      expect(app.screen()).toEqual(['EU hosting', 'Two languages', 'Fixed price']);
      expect(app.lastNotice()).toMatchObject({ tone: 'error', title: '“Two languages” was not duplicated', description, key: app.notices[0].key });
      expect(app.notices[0].key).toBeDefined();
    });

    it('says when no answer came', async () => {
      const app = start(items);
      app.fake.fail('duplicate', 'offline', 'offline', 'offline');
      app.queue.duplicate(app.keyOf('Two languages'));
      await app.idle();

      expect(app.lastNotice()).toMatchObject({ description: 'The server gave no clear answer. Try again.' });
      expect(app.fake.texts('constraint')).toHaveLength(3);
    });

    it('keeps a text that waited for a copy that failed, and saves it as a new one with everything it had', async () => {
      const app = start(items);
      app.fake.fail('duplicate', { status: 409, code: 'ProjectBusy' });
      const copyKey = app.queue.duplicate(app.keyOf('EU hosting')) as string;
      app.queue.changeText(copyKey, 'EU backups', '');
      await app.idle();
      expect(app.status(copyKey)).toMatchObject({ isGone: true, textFailure: noCopy });
      expect(app.fake.actions()).toEqual(['duplicate']);

      app.queue.saveAsNew(copyKey);
      await app.idle();
      expect(app.fake.texts('constraint')).toEqual(['EU hosting', 'Two languages', 'Fixed price', 'EU backups']);
      expect(app.fake.byText('EU backups')).toMatchObject({ description: 'Law', sourceDocumentId: brief });
      expect(app.screen()).toEqual(app.fake.texts('constraint'));
    });

    it('keeps what is typed in the open input of a copy that failed', async () => {
      const app = start(items);
      app.fake.fail('duplicate', limit);
      const copyKey = app.queue.duplicate(app.keyOf('EU hosting')) as string;
      app.queue.lastSeen.set(copyKey, app.queue.view().items.find(({ id }) => id === copyKey) as Boundary);
      app.queue.setDraft('text', { kind: 'text', key: copyKey, text: 'EU back', baseVersion: '' });
      await app.idle();

      expect(app.queue.getState().drafts.size).toBe(0);
      expect(app.status(copyKey)).toMatchObject({ isGone: true, textFailure: noCopy });
      expect(app.screen()).toEqual(['EU hosting', 'Two languages', 'Fixed price', 'EU back']);
    });

    it('copies a text that is on its way, but not one that could not be stored', async () => {
      const app = start(items);
      const { id, version } = app.itemOf('Two languages');
      app.queue.changeText(id, 'Three languages', version);
      app.queue.duplicate(id);
      expect(app.screen()).toEqual(['EU hosting', 'Three languages', 'Three languages', 'Fixed price']);
      await app.idle();
      expect(app.fake.texts('constraint')).toEqual(app.screen());

      app.fake.fail('text', limit);
      app.fake.fail('describe', limit);
      const price = app.itemOf('Fixed price');
      app.queue.changeText(price.id, 'Not stored', price.version);
      app.queue.describe(price.id, 'Not stored either', price.version);
      await app.idle();
      const release = app.fake.hold();
      const copyKey = app.queue.duplicate(price.id);
      const copy = () => app.queue.view().items.find((item) => item.id === copyKey);
      expect(copy()).toMatchObject({ text: 'Fixed price', description: '' });
      expect(app.lastNotice()).toMatchObject({ title: 'Duplicated “Fixed price”' });
      release();
      await app.idle();

      expect(copy()).toMatchObject({ text: 'Fixed price', description: '' });
      expect(app.screen().slice(-2)).toEqual(['Not stored', 'Fixed price']);
      expect(app.status(price.id)).toMatchObject({ textFailure: { reason: 'refused' }, descriptionFailure: { reason: 'refused' } });
    });

    it('finds the copy again when others have moved the original meanwhile', async () => {
      const app = start(items);
      app.fake.byOther.changeType('Two languages', 'exclusion');
      const copyKey = app.queue.duplicate(app.keyOf('Two languages')) as string;
      app.queue.changeText(copyKey, 'Three languages', '');
      await app.idle();

      expect(app.screen('exclusion')).toEqual(['Two languages', 'Three languages']);
      expect(app.itemOf('Three languages').id).toBe(copyKey);
    });
  });

  describe('deleting and undoing', () => {
    it('brings everything back to its place', async () => {
      const app = start(items);
      const id = app.keyOf('EU hosting');
      app.queue.remove(id);
      expect(app.screen()).toEqual(['Two languages', 'Fixed price']);
      expect(app.lastNotice()).toMatchObject({ title: 'Deleted “EU hosting”' });

      app.lastNotice()?.undo?.();
      expect(app.screen()).toEqual(['EU hosting', 'Two languages', 'Fixed price']);
      await app.idle();

      expect(app.fake.texts('constraint')).toEqual(['EU hosting', 'Two languages', 'Fixed price']);
      expect(app.fake.byText('EU hosting')).toMatchObject({ description: 'Law', sourceDocumentId: brief });
      expect(app.keyOf('EU hosting')).toBe(id);
      expect(app.lastNotice()).toMatchObject({ title: 'Restored “EU hosting”', description: undefined });
      expect(app.queue.getState().deletes).toEqual([]);
    });

    it.each([
      [[0, 1, 2], [0, 1, 2]],
      [[0, 1, 2], [2, 1, 0]],
      [[2, 0, 1], [1, 2, 0]],
      [[1, 0, 2], [0, 2, 1]],
    ])('restores the order when %j are deleted and undone as %j', async (deleted, undone) => {
      const app = start(items);
      const keys = items.slice(0, 3).map(({ id }) => id);
      deleted.forEach((index) => app.queue.remove(keys[index]));
      await app.idle();

      for (const index of undone) {
        const entry = app.queue.getState().deletes.find(({ key }) => key === keys[index]);
        app.queue.undoDelete(entry?.id ?? '');
        await app.idle();
      }

      expect(app.fake.texts('constraint')).toEqual(['EU hosting', 'Two languages', 'Fixed price']);
      expect(app.screen()).toEqual(app.fake.texts('constraint'));
    });

    it('says when the source is gone', async () => {
      const documentIds = [brief];
      const app = start(items, documentIds);
      app.queue.remove(app.keyOf('EU hosting'));
      await app.idle();
      documentIds.pop();

      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();

      expect(app.itemOf('EU hosting').sourceDocumentId).toBeNull();
      expect(app.lastNotice()?.description).toBe('Its source document no longer exists.');
    });

    it('stays available when the project is full', async () => {
      const full = [...items, ...Array.from({ length: 495 }, (_, index) => boundary('exclusion', `Exclusion ${index}`))];
      const app = start(full);
      app.queue.remove(app.keyOf('EU hosting'));
      app.queue.add('exclusion', ['The last one']);
      await app.idle();

      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();

      expect(app.lastNotice()).toMatchObject({ tone: 'error', title: '“EU hosting” was not restored' });
      expect(app.lastNotice()?.description).toContain('A project can have at most 500 boundaries.');
      expect(app.queue.getState().deletes).toMatchObject([{ state: 'ready' }]);
    });

    it('takes a text that is not saved with it and brings it back', async () => {
      const app = start(items);
      const { id, version } = app.itemOf('Two languages');
      app.fake.fail('text', { status: 409, code: 'ProjectBusy' });
      app.queue.changeText(id, 'Three languages', version);
      await app.idle();

      app.queue.remove(id);
      await app.idle();
      expect(app.queue.hasUnsavedText).toBe(false);
      app.queue.undoDelete(app.queue.getState().deletes[0].id);
      await app.idle();
      expect(app.status(id)?.textFailure).toBeDefined();

      app.queue.retry(id, 'text');
      await app.idle();
      expect(app.fake.texts('constraint')).toEqual(['EU hosting', 'Three languages', 'Fixed price']);
    });
  });
});
