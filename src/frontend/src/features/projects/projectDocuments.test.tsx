import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { SortableMove } from '@/components/ui/SortableList';
import { setSignInNavigator } from '@/lib/api/signIn';
import { boundariesServer, boundary } from '@/test/boundariesServer';
import { documentsServer, storedDocument, type StoredDocument } from '@/test/documentsServer';
import { anonymousUser, currentUser, defaultEstimationModel, defaultWarrantyModel, problem, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';
import type { Boundary } from './api';

// jsdom has no layout, so a drag cannot run here (the SortableList stories drag in a browser).
// The real list renders; this only records its props, so a test can make the drop happen
const sortable = vi.hoisted(() => ({ root: undefined as { onMove: (move: SortableMove) => void; disabled?: boolean } | undefined }));
vi.mock('@/components/ui/SortableList', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui/SortableList')>();
  const { createElement } = await import('react');
  type RootProps = Parameters<typeof actual.SortableList.Root>[0];
  function RecordingRoot(props: RootProps) {
    sortable.root = props;
    return createElement(actual.SortableList.Root, props);
  }
  return { ...actual, SortableList: { ...actual.SortableList, Root: RecordingRoot } };
});

// Repeats without the waiting between them
vi.mock('@/lib/api/idempotency', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/idempotency')>();
  return { ...actual, repeatUntilAnswered: <T,>(send: () => Promise<T>) => actual.repeatUntilAnswered(send, [0, 0]) };
});

// The renderer loads lazily; loading it once up front keeps the tests inside findBy's timeout on a busy machine
beforeAll(async () => {
  await import('@/components/ui/MarkdownView/MarkdownRenderer');
});

const gardenId = '0193f0b6-0000-7000-8000-000000000001';
const root = `/projects/${gardenId}/documents`;
const project = { id: gardenId, name: 'Garden', version: 'p1', estimation: defaultEstimationModel, ...defaultWarrantyModel };

const brief = () =>
  storedDocument('Brief', { shortDescription: 'Read this **first**.', origin: 'From https://example.com/brief.docx', content: '# Goals\n\nLess calls.' });
const sample = () => [brief(), storedDocument('Requirements', { content: 'Version 2' }), storedDocument('Glossary')];

/** Opens the overview, or the document with the name in `open`, or another address below the section */
async function start(documents: StoredDocument[] = sample(), open = '', boundaries: readonly Boundary[] = [], boundariesStatus?: number) {
  const stored = boundariesServer(boundaries);
  stored.state.readStatus = boundariesStatus;
  const fake = documentsServer(documents, () => stored.state.items.length);
  server.use(
    currentUser(),
    ...fake.handlers,
    ...stored.handlers,
    http.get('*/api/projects/:id', ({ params }) => (params.id === gardenId ? HttpResponse.json(project) : problem(404))),
    http.get('*/api/projects/:id/areas', () => HttpResponse.json({ version: 'a1', shareTotal: 0, sharesComplete: false, items: [] })),
    http.get('*/api/projects/:id/work-items', () => HttpResponse.json({ items: [] })),
  );
  const path = documents.find((document) => document.name === open)?.id ?? open;
  const rendered = renderWithRouter(routeTree, { initialPath: path === '' ? root : `${root}/${path}` });
  await screen.findByRole('heading', { level: 2 });
  return { ...rendered, fake, stored, pathname: () => rendered.router.state.location.pathname };
}

const click = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }));
const field = (name: RegExp) => screen.findByRole<HTMLInputElement>('textbox', { name });
const nameField = () => field(/^Name/);
const contentField = () => field(/^Content/);
/** Adds text at the end of a field in one go. Key by key, every one of these forms would take a second on a busy machine */
const enter = async (box: HTMLElement, text: string) => {
  await userEvent.click(box);
  await userEvent.paste(text);
};
const heading = (name: string) => screen.findByRole('heading', { level: 2, name });
const menu = () => screen.getByRole('navigation', { name: 'Project sections' });
const overviewNames = () =>
  within(screen.getByRole('list', { name: 'Documents' }))
    .getAllByRole('link')
    .map((link) => link.textContent)
    .filter((text) => !text.startsWith('http'));
/** The person comes back to the browser window, which loads everything shown again */
const returnToWindow = () => act(() => void window.dispatchEvent(new Event('visibilitychange')));
const sentActions = (fake: ReturnType<typeof documentsServer>) => fake.state.sent.map(({ action }) => action);

async function edit(name: string, documents = sample()) {
  const started = await start(documents, name);
  await click('Edit');
  await nameField();
  return started;
}

describe('the overview', () => {
  it('explains documents while there are none and offers the first step', async () => {
    const { pathname } = await start([]);

    expect(screen.getByRole('heading', { level: 3, name: 'No documents yet' })).toBeInTheDocument();
    expect(screen.getByText(/background of the project for people and AI/)).toHaveTextContent(
      'Documents hold the background of the project for people and AI. Typical ones are a brief, requirements, a glossary and open questions. ' +
        'What the project must respect, assumes or will not do belongs to Boundaries.',
    );
    expect(within(screen.getByText(/background of the project/)).getByRole('link', { name: 'Boundaries' })).toHaveAttribute(
      'href',
      `/projects/${gardenId}/boundaries`,
    );
    expect(screen.queryByRole('button', { name: 'Copy context for AI' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('link', { name: 'Add document' }));
    expect(await nameField()).toHaveFocus();
    expect(pathname()).toBe(`${root}/new`);
  });

  it('lists the documents in their order with short description, mark and last change', async () => {
    await start([brief(), storedDocument('Old', { state: 'outdated', lastChangedBy: 'Eva Example' })]);

    const rows = within(screen.getByRole('list', { name: 'Documents' })).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByRole('link', { name: 'Brief' })).toBeInTheDocument();
    expect((await within(rows[0]).findByText('first')).tagName).toBe('STRONG');
    expect(within(rows[0]).getByText(/^Last changed/)).toHaveTextContent(/^Last changed 1 Dec 2026, \d\d:\d\d by Petr Example$/);
    expect(within(rows[0]).queryByText('Outdated')).not.toBeInTheDocument();
    expect(within(rows[1]).getByText('Outdated')).toBeInTheDocument();
    expect(within(rows[1]).getByText(/by Eva Example$/)).toBeInTheDocument();
  });

  it('has no place for more than 50 documents and says so', async () => {
    const { fake } = await start(Array.from({ length: 50 }, (_, index) => storedDocument(`Document ${index + 1}`)));

    const add = screen.getByRole('button', { name: 'Add document' });
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription('A project can have at most 50 documents.');

    fake.byOther.remove('Document 7');
    returnToWindow();
    expect(await screen.findByRole('link', { name: 'Add document' })).toBeInTheDocument();
  });

  it('keeps the project usable when the documents fail to load, and can try again', async () => {
    const fake = documentsServer(sample());
    fake.fail('list', { status: 500, traceId: 'abc123' }, { status: 500, traceId: 'abc123' });
    server.use(
      currentUser(),
      ...fake.handlers,
      http.get('*/api/projects/:id', () => HttpResponse.json(project)),
    );
    renderWithRouter(routeTree, { initialPath: root });

    expect(await screen.findByRole('alert')).toHaveTextContent('This section could not be loaded. Reference: abc123');
    expect(screen.getByRole('heading', { level: 1, name: 'Garden' })).toBeInTheDocument();
    expect(within(menu()).getByRole('link', { name: 'Documents' })).toBeInTheDocument();

    await click('Try again');
    await waitFor(() => expect(overviewNames()).toEqual(['Brief', 'Requirements', 'Glossary']));
  });

  it('shows what other members changed after coming back to the window', async () => {
    const { fake } = await start();
    fake.byOther.save('Brief', { name: 'Client brief', lastChangedBy: 'Eva Example' });
    fake.byOther.remove('Glossary');
    fake.byOther.add('Constraints');

    returnToWindow();

    await waitFor(() => expect(overviewNames()).toEqual(['Client brief', 'Requirements', 'Constraints']));
    expect(screen.getByText(/by Eva Example$/)).toBeInTheDocument();
  });
});

describe('adding a document', () => {
  async function fillNew(documents = sample()) {
    const started = await start(documents, 'new');
    await enter(await nameField(), ' Constraints ');
    await enter(await field(/^Short description/), 'What limits **us**');
    await enter(await field(/^Origin/), 'E-mail from the client');
    await enter(await contentField(), '## Law\n\nGDPR');
    return started;
  }

  it('stores the document as the last one and opens it for reading', async () => {
    const { fake, pathname } = await fillNew();

    await click('Save');

    expect(await heading('Constraints')).toHaveFocus();
    expect(await screen.findByText('Document added')).toBeInTheDocument();
    expect(fake.names()).toEqual(['Brief', 'Requirements', 'Glossary', 'Constraints']);
    expect(pathname()).toBe(`${root}/${fake.byName('Constraints').id}`);
    expect(fake.state.sent).toEqual([
      {
        action: 'add',
        key: expect.stringMatching(/^[0-9a-f-]{36}$/),
        body: {
          name: 'Constraints',
          shortDescription: 'What limits **us**',
          origin: 'E-mail from the client',
          content: '## Law\n\nGDPR',
        },
      },
    ]);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 4, name: 'Law' })).toBeInTheDocument();
    expect(within(menu()).getByRole('link', { name: 'Constraints' })).toHaveAttribute('aria-current', 'page');
  });

  it('needs only a name', async () => {
    const { fake } = await start([], 'new');
    await userEvent.type(await nameField(), 'Notes{Enter}');

    expect(await heading('Notes')).toBeInTheDocument();
    expect(screen.getByText('This document has no content yet.')).toBeInTheDocument();
    expect(fake.names()).toEqual(['Notes']);
  });

  it('stores one document when the first answer is lost', async () => {
    const { fake } = await fillNew();
    fake.fail('add', 'lost');

    await click('Save');

    expect(await heading('Constraints')).toBeInTheDocument();
    expect(fake.names().filter((name) => name === 'Constraints')).toHaveLength(1);
    expect(new Set(fake.state.sent.map(({ key }) => key)).size).toBe(1);
  });

  it('accepts another try with the same texts after every answer was lost, also when the list has the document already', async () => {
    const { fake } = await fillNew();
    fake.fail('add', 'lost', 'lost', 'lost');
    await click('Save');
    expect(await screen.findByText('The server could not be reached. Your changes are still here; try again.')).toBeInTheDocument();
    expect(await within(menu()).findByRole('link', { name: 'Constraints' })).toBeInTheDocument();

    await click('Save');

    expect(await heading('Constraints')).toBeInTheDocument();
    expect(fake.names().filter((name) => name === 'Constraints')).toHaveLength(1);
    expect(sentActions(fake)).toEqual(['add', 'add', 'add', 'add']);
  });

  it('sends changed texts under another key', async () => {
    const { fake } = await fillNew();
    fake.fail('add', { status: 400 });
    await click('Save');
    await screen.findByText('The document could not be saved. Try again.');

    await enter(await contentField(), ' and more');
    await click('Save');

    expect(await heading('Constraints')).toBeInTheDocument();
    const [first, second, ...others] = fake.state.sent.map(({ key }) => key);
    expect(second).not.toBe(first);
    expect(others).toEqual([]);
  });

  it('keeps the typed text when someone else took the last free place', async () => {
    const { fake } = await start(Array.from({ length: 49 }, (_, index) => storedDocument(`Document ${index + 1}`)), 'new');
    await enter(await nameField(), 'Mine');
    fake.byOther.add('Theirs');

    await click('Save');

    expect(await screen.findByText('A project can have at most 50 documents.')).toBeInTheDocument();
    expect(await nameField()).toHaveValue('Mine');
  });

  it('says that there is no room when opened at the limit', async () => {
    await start(Array.from({ length: 50 }, (_, index) => storedDocument(`Document ${index + 1}`)), 'new');

    expect(await heading('No room for another document')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the documents' })).toHaveAttribute('href', root);
  });

  it('returns to the overview with "Close", and asks first when something was typed', async () => {
    const { fake, pathname } = await start(sample(), 'new');
    await enter(await nameField(), 'Draft');

    await click('Close');
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Stay' }));
    expect(await nameField()).toHaveValue('Draft');

    await click('Close');
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Leave without saving' }));

    await waitFor(async () => expect(await heading('Documents')).toHaveFocus());
    expect(pathname()).toBe(root);
    expect(fake.state.sent).toEqual([]);
  });
});

describe('reading a document', () => {
  it('shows the texts formatted, the origin with its address, and no input', async () => {
    await start(sample(), 'Brief');

    expect(await heading('Brief')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 3, name: 'Goals' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /example\.com\/brief\.docx/ })).toHaveAttribute('target', '_blank');
    expect(screen.getByText(/^Last changed/)).toHaveTextContent(/^Last changed 1 Dec 2026, \d\d:\d\d by Petr Example$/);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it.each([
    ['an unknown document', '0193f0f0-0000-7000-8000-ffffffffffff'],
    ['a malformed address', 'context'],
  ])('says that %s does not exist and leads to the overview', async (_case, address) => {
    const { fake, pathname } = await start(sample(), address);

    expect(await heading('This document does not exist')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Garden' })).toBeInTheDocument();
    expect(fake.state.reads.context).toBe(0);

    await userEvent.click(screen.getByRole('link', { name: 'Go to the documents' }));
    expect(await heading('Documents')).toBeInTheDocument();
    expect(pathname()).toBe(root);
  });

  it('keeps the texts and says so when someone else deletes the document meanwhile', async () => {
    const { fake } = await start(sample(), 'Brief');
    fake.byOther.remove('Brief');

    returnToWindow();

    expect(await screen.findByRole('alert')).toHaveTextContent('Someone deleted this document.');
    expect(await heading('Brief')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Go to the documents' }));
    await waitFor(() => expect(overviewNames()).toEqual(['Requirements', 'Glossary']));
  });

  it('says that the whole project is gone', async () => {
    await start(sample(), 'Brief');
    server.use(http.get('*/api/projects/:id/documents', () => problem(404)), http.get('*/api/projects/:id/documents/:documentId', () => problem(404)));

    returnToWindow();

    expect(await screen.findByText('This project no longer exists, or you are no longer a member.')).toBeInTheDocument();
  });
});

describe('editing a document', () => {
  it('saves the four texts together, stays open, and shows them after "Close"', async () => {
    const { fake } = await edit('Brief');
    const { id, version } = fake.byName('Brief');
    expect(await nameField()).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-disabled', 'true');

    await enter(await nameField(), ' 2027');
    await userEvent.clear(await field(/^Short description/));
    await enter(await field(/^Origin/), ' by post');
    await userEvent.clear(await contentField());
    await enter(await contentField(), 'New content');
    await click('Save');

    expect(await screen.findByText('Document saved')).toBeInTheDocument();
    expect(fake.state.sent).toEqual([
      {
        action: 'save',
        documentId: id,
        body: { name: 'Brief 2027', shortDescription: '', origin: 'From https://example.com/brief.docx by post', content: 'New content', version },
      },
    ]);
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(save).toHaveFocus();
    expect(within(menu()).getByRole('link', { name: 'Brief 2027' })).toBeInTheDocument();

    await click('Close');
    expect(await heading('Brief 2027')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus();
    expect(await screen.findByText('New content')).toBeInTheDocument();
    expect(screen.getByText(/^Last changed/)).toHaveTextContent(/^Last changed 27 Dec 2026, \d\d:\d\d by Jana Nováková$/);
  });

  it('saves twice in a row with the version of the first save', async () => {
    const { fake } = await edit('Glossary');
    await enter(await contentField(), 'One');
    await click('Save');
    await waitFor(() => expect(fake.byName('Glossary').content).toBe('One'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-disabled', 'true'));

    await enter(await contentField(), ', two');
    await click('Save');

    await waitFor(() => expect(fake.byName('Glossary').content).toBe('One, two'));
  });

  it('asks before "Close" throws typed text away', async () => {
    const { fake } = await edit('Glossary');
    await enter(await contentField(), 'Draft');

    await click('Close');
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Leave without saving' }));

    expect(await screen.findByText('This document has no content yet.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus();
    expect(fake.state.sent).toEqual([]);
  });

  it.each([
    ['nothing', '', 'A document name cannot be empty.'],
    ['the name of another document', 'GLOSSARY', 'Another document of this project already has this name.'],
  ])('refuses %s as the name without asking the server', async (_case, name, message) => {
    const { fake } = await edit('Brief');
    await userEvent.clear(await nameField());
    if (name) {
      await userEvent.type(await nameField(), name);
    }

    await click('Save');

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(await nameField()).toHaveFocus();
    expect(fake.state.sent).toEqual([]);
  });

  it('shows the message of the server at the name when someone else took it a moment ago', async () => {
    const { fake } = await edit('Brief');
    fake.byOther.add('Constraints');
    await userEvent.clear(await nameField());
    await enter(await nameField(), 'Constraints');

    await click('Save');

    expect(await screen.findByText('Another document of this project already has this name.')).toBeInTheDocument();
    expect(await nameField()).toHaveValue('Constraints');
    expect(await within(menu()).findByRole('link', { name: 'Constraints' })).toBeInTheDocument();
    expect(sentActions(fake)).toEqual(['save']);
  });

  it('refuses a text above its limit and keeps all of it', async () => {
    const { fake } = await edit('Glossary');
    await enter(await contentField(), 'x'.repeat(200_001));

    await click('Save');

    expect(await screen.findByText('The content of a document cannot be longer than 200,000 characters.')).toBeInTheDocument();
    expect((await contentField()).value).toHaveLength(200_001);
    expect(fake.state.sent).toEqual([]);
  });

  it.each([
    ['the server fails', { status: 500 }, 'The document could not be saved. Try again.'],
    ['the connection is lost', 'offline', 'The server could not be reached. Your changes are still here; try again.'],
    [
      'others keep changing the documents',
      { status: 409, code: 'ProjectBusy' },
      'Others are changing this project right now. Nothing was changed, please try again.',
    ],
  ] as const)('keeps the text for another try when %s', async (_case, fault, message) => {
    const { fake } = await edit('Glossary');
    fake.fail('save', fault);
    await enter(await contentField(), 'Draft');

    await click('Save');
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(await contentField()).toHaveValue('Draft');

    await click('Save');
    await waitFor(() => expect(fake.byName('Glossary').content).toBe('Draft'));
  });

  it('does not overwrite what someone else saved, and loads it after a confirmation', async () => {
    const { fake } = await edit('Requirements');
    fake.byOther.save('Requirements', { content: 'Version 3' });
    await enter(await contentField(), ' and mine');

    await click('Save');
    expect(await contentField()).toHaveValue('Version 2 and mine');
    await click('Load latest version');
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: /^Load latest/ }));

    await waitFor(async () => expect(await contentField()).toHaveValue('Version 3'));
    expect(fake.byName('Requirements').content).toBe('Version 3');
    await enter(await contentField(), ', mine too');
    await click('Save');
    await waitFor(() => expect(fake.byName('Requirements').content).toBe('Version 3, mine too'));
  });

  it('never replaces typed text when the page loads the document again', async () => {
    const { fake } = await edit('Requirements');
    await enter(await contentField(), ' and mine');
    fake.byOther.save('Requirements', { content: 'Version 3' });
    const { one } = fake.state.reads;

    returnToWindow();

    await waitFor(() => expect(fake.state.reads.one).toBeGreaterThan(one));
    expect(await contentField()).toHaveValue('Version 2 and mine');
  });

  it('keeps the text of a document someone else deleted and can save it as a new one', async () => {
    const { fake, pathname } = await edit('Requirements');
    const { id } = fake.byName('Requirements');
    fake.byOther.remove('Requirements');
    await enter(await contentField(), ' and mine');

    await click('Save');
    await click('Save as new document');

    expect(await heading('Requirements')).toHaveFocus();
    expect(fake.byName('Requirements').content).toBe('Version 2 and mine');
    expect(fake.byName('Requirements').id).not.toBe(id);
    expect(pathname()).toBe(`${root}/${fake.byName('Requirements').id}`);
  });

  it('can discard the text of a document someone else deleted', async () => {
    const { fake, pathname } = await edit('Requirements');
    fake.byOther.remove('Requirements');
    returnToWindow();

    await click('Discard');

    expect(await heading('Documents')).toBeInTheDocument();
    expect(pathname()).toBe(root);
    expect(fake.names()).toEqual(['Brief', 'Glossary']);
  });

  it('says so when the whole project is gone', async () => {
    await edit('Requirements');
    server.use(
      http.get('*/api/projects/:id/documents', () => problem(404)),
      http.put('*/api/projects/:id/documents/:documentId', () => problem(404)),
    );
    await enter(await contentField(), ' and mine');

    await click('Save');

    expect(await screen.findByText(/This project no longer exists/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save as new document' })).not.toBeInTheDocument();
    expect(await contentField()).toHaveValue('Version 2 and mine');
  });

  it('asks before another document takes the place of unsaved text', async () => {
    const { fake, pathname } = await edit('Brief');
    const { id } = fake.byName('Brief');
    await enter(await contentField(), ' More.');

    await userEvent.click(within(menu()).getByRole('link', { name: 'Glossary' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Stay' }));
    expect(pathname()).toBe(`${root}/${id}`);
    expect((await contentField()).value).toMatch(/ More\.$/);

    await userEvent.click(within(menu()).getByRole('link', { name: 'Glossary' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Leave without saving' }));
    // Another document opens for reading
    expect(await heading('Glossary')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});

describe('deleting a document', () => {
  /** Confirms once the number of boundaries is known */
  const confirm = async () => {
    const button = within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete document' });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
  };

  it('names the document, and changes nothing when cancelled', async () => {
    const { fake } = await start(sample(), 'Requirements');
    await click('Delete');

    const dialog = await screen.findByRole('alertdialog', { name: 'Delete the document "Requirements"?' });
    expect(dialog).toHaveTextContent('deleted permanently for every member');
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(fake.state.sent).toEqual([]);
  });

  it('opens the overview without the document, with a message and focus on the heading', async () => {
    const { fake, pathname, queryClient } = await start(sample(), 'Requirements');
    const { id, version } = fake.byName('Requirements');
    // The route and the page each load the document when it opens
    await waitFor(() => expect(fake.state.reads.one).toBe(2));
    await click('Delete');

    await confirm();

    await waitFor(async () => expect(await heading('Documents')).toHaveFocus());
    expect(await screen.findByText('Document deleted')).toBeInTheDocument();
    expect(pathname()).toBe(root);
    expect(overviewNames()).toEqual(['Brief', 'Glossary']);
    expect(within(menu()).queryByRole('link', { name: 'Requirements' })).not.toBeInTheDocument();
    expect(fake.state.sent).toEqual([{ action: 'delete', documentId: id, body: version }]);
    // The deleted document is not asked for again
    expect(fake.state.reads.one).toBe(2);
    expect(queryClient.getQueryCache().findAll({ queryKey: ['projects', 'detail', gardenId, 'documents', 'detail', id] })).toEqual([]);
  });

  it('is refused when the texts changed, shows the latest ones, and works the second time', async () => {
    const { fake } = await start(sample(), 'Requirements');
    // The route and the page each load the document when it opens. A later load would already bring version 3
    await waitFor(() => expect(fake.state.reads.one).toBe(2));
    fake.byOther.save('Requirements', { content: 'Version 3' });
    await click('Delete');
    await confirm();

    expect(await screen.findByText('The document was not deleted')).toBeInTheDocument();
    expect(await screen.findByText('Version 3')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(fake.names()).toContain('Requirements');

    await click('Delete');
    await confirm();
    expect(await heading('Documents')).toBeInTheDocument();
    expect(fake.names()).not.toContain('Requirements');
  });

  const withSource = (text: string, documentId: string | null) => boundary('constraint', text, { sourceDocumentId: documentId });

  it.each([
    [0, /It cannot be undone\.$/],
    [1, /1 boundary will lose its source\.$/],
    [3, /3 boundaries will lose their source\.$/],
  ])('says that %i boundaries lose their source', async (count, text) => {
    const documents = sample();
    const { id } = documents[1];
    const boundaries = [withSource('None', null), withSource('Another', documents[0].id), ...Array.from({ length: count }, (_, index) => withSource(`B${index}`, id))];
    const { stored } = await start(documents, 'Requirements', boundaries);
    expect(stored.state.reads).toBe(0);
    await click('Delete');

    const button = within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete document' });
    await waitFor(() => expect(button).toBeEnabled());
    expect(screen.getByText(/deleted permanently for every member/)).toHaveTextContent(text);

    await confirm();
    await heading('Documents');
    // The section shows them without the source
    await userEvent.click(within(menu()).getByRole('link', { name: 'Boundaries' }));
    await heading('Boundaries');
    await waitFor(() => expect(stored.state.reads).toBeGreaterThan(1));
  });

  it('cannot delete while the number of boundaries is not known, and can ask again', async () => {
    const { fake, stored } = await start(sample(), 'Requirements');
    stored.state.readStatus = 400;
    await click('Delete');

    const dialog = within(await screen.findByRole('alertdialog'));
    expect(await dialog.findByText(/The boundaries could not be loaded/)).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Delete document' })).toBeDisabled();

    stored.state.readStatus = undefined;
    await userEvent.click(dialog.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Delete document' })).toBeEnabled());
    await confirm();
    expect(await heading('Documents')).toBeInTheDocument();
    expect(fake.names()).not.toContain('Requirements');
  });

  it('is done when someone else was faster', async () => {
    const { fake } = await start(sample(), 'Requirements');
    await click('Delete');
    fake.byOther.remove('Requirements');

    await confirm();

    expect(await screen.findByText('Document deleted')).toBeInTheDocument();
    expect(await heading('Documents')).toBeInTheDocument();
  });

  it('keeps the dialog with the reason when it fails, and sends one request for a double click', async () => {
    const { fake } = await start(sample(), 'Requirements');
    fake.fail('delete', { status: 500 });
    await click('Delete');
    await confirm();
    expect(await screen.findByText('The document could not be deleted. Try again.')).toBeInTheDocument();

    const release = fake.hold();
    await userEvent.dblClick(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete document' }));
    release();

    expect(await heading('Documents')).toBeInTheDocument();
    expect(sentActions(fake)).toEqual(['delete', 'delete']);
  });
});

describe('the end of the session', () => {
  const signInAgain = async () => {
    const banner = await screen.findByRole('region', { name: 'Session ended' });
    server.use(currentUser());
    await userEvent.click(within(banner).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Session ended' })).not.toBeInTheDocument());
  };

  it('keeps the text of an edited document, which can be saved after signing in again', async () => {
    const navigate = vi.fn();
    setSignInNavigator(navigate);
    const { fake } = await edit('Glossary');
    await enter(await contentField(), 'Draft');
    server.use(anonymousUser());
    fake.fail('save', { status: 401 });

    await click('Save');
    await screen.findByRole('region', { name: 'Session ended' });
    expect(navigate).not.toHaveBeenCalled();
    expect(await contentField()).toHaveValue('Draft');

    await signInAgain();
    await click('Save');
    await waitFor(() => expect(fake.byName('Glossary').content).toBe('Draft'));
  });

  it('keeps a new document, which is then added once', async () => {
    const { fake } = await start(sample(), 'new');
    await enter(await nameField(), 'Constraints');
    server.use(anonymousUser());
    fake.fail('add', { status: 401 });

    await click('Save');
    await signInAgain();
    expect(await nameField()).toHaveValue('Constraints');
    await click('Save');

    expect(await heading('Constraints')).toBeInTheDocument();
    expect(fake.names().filter((name) => name === 'Constraints')).toHaveLength(1);
  });

  it('starts sign-in as usual while a document is only read', async () => {
    const navigate = vi.fn();
    setSignInNavigator(navigate);
    const { fake } = await start(sample(), 'Brief');
    fake.fail('one', { status: 401 });

    returnToWindow();

    await waitFor(() => expect(navigate).toHaveBeenCalledOnce());
  });
});

describe('copying the context for AI', () => {
  const written: string[] = [];
  const write = vi.fn(async ([item]: { data: Record<string, Promise<Blob>> }[]) => {
    written.push(await (await item.data['text/plain']).text());
  });

  beforeEach(() => {
    written.length = 0;
    write.mockClear();
    // jsdom has neither
    vi.stubGlobal(
      'ClipboardItem',
      class {
        readonly data: Record<string, Promise<Blob>>;
        constructor(data: Record<string, Promise<Blob>>) {
          this.data = data;
        }
      },
    );
    Object.defineProperty(navigator, 'clipboard', { value: { write }, configurable: true });
    return () => {
      vi.unstubAllGlobals();
      Reflect.deleteProperty(navigator, 'clipboard');
    };
  });

  // userEvent brings its own clipboard, which would replace the one above
  const copy = () => act(async () => (await screen.findByRole('button', { name: 'Copy context for AI' })).click());

  it('copies the current documents as stored now and says how much it was', async () => {
    const { fake } = await start([...sample(), storedDocument('Requirements v1', { state: 'outdated' })]);
    fake.byOther.save('Requirements', { content: 'Version 3' });

    await copy();

    expect(await screen.findByText('Context copied')).toBeInTheDocument();
    const text = 'Brief: # Goals\n\nLess calls.\nRequirements: Version 3\nGlossary: ';
    expect(written).toEqual([text]);
    expect(screen.getByText(`3 documents, ${text.length} characters. 1 outdated document was left out.`)).toBeInTheDocument();
  });

  it('does not mention outdated documents when there are none', async () => {
    await start([storedDocument('Brief', { content: 'Text' })]);

    await copy();

    expect(await screen.findByText('1 document, 11 characters.')).toBeInTheDocument();
  });

  it.each([
    ['the browser refuses', () => write.mockRejectedValueOnce(new DOMException('No', 'NotAllowedError')), /refused access to the clipboard/],
    ['the connection is lost', (fake: ReturnType<typeof documentsServer>) => fake.fail('context', 'offline'), 'The server could not be reached. Try again.'],
  ])('reports no success when %s, and works at the next try', async (_case, breakIt, message) => {
    const { fake } = await start();
    breakIt(fake);

    await copy();
    expect(await screen.findByText('The context was not copied')).toBeInTheDocument();
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByText('Context copied')).not.toBeInTheDocument();

    await copy();
    expect(await screen.findByText('Context copied')).toBeInTheDocument();
  });

  it('is unavailable with a reason while all documents are outdated', async () => {
    const { fake } = await start([storedDocument('Old', { state: 'outdated' })]);

    const button = screen.getByRole('button', { name: 'Copy context for AI' });
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    expect(button).toHaveAccessibleDescription('All documents are marked as outdated and there are no boundaries.');
    await copy();
    expect(fake.state.reads.context).toBe(0);
  });

  const boundaries = () => [boundary('constraint', 'EU hosting'), boundary('exclusion', 'SEO')];

  it('says how many boundaries were copied, and does not load them for that', async () => {
    const { stored } = await start([storedDocument('Brief', { content: 'Text' })], '', boundaries());
    await copy();

    expect(await screen.findByText('1 document, 2 boundaries, 25 characters.')).toBeInTheDocument();
    expect(stored.state.reads).toBe(0);
  });

  it('copies only boundaries when there is no document, or no current one', async () => {
    const { fake } = await start([], '', boundaries());
    await copy();
    expect(await screen.findByText('2 boundaries, 13 characters.')).toBeInTheDocument();

    fake.state.documents = [storedDocument('Old', { state: 'outdated' })];
    returnToWindow();
    await screen.findByRole('list', { name: 'Documents' });
    await copy();
    expect(await screen.findByText('2 boundaries, 13 characters. 1 outdated document was left out.')).toBeInTheDocument();
  });

  it('stays available when the boundaries cannot be loaded, and lets the server decide', async () => {
    const { fake, stored } = await start([storedDocument('Old', { state: 'outdated' })], '', [], 400);
    await waitFor(() => expect(stored.state.reads).toBeGreaterThan(0));
    await copy();
    expect(await screen.findByText('The context was not copied')).toBeInTheDocument();
    expect(screen.getByText('All documents are marked as outdated and there are no boundaries.')).toBeInTheDocument();
    expect(fake.state.reads.context).toBe(1);
  });
});

describe('copying without documents', () => {
  it('is not offered while the boundaries cannot be loaded', async () => {
    const { stored } = await start([], '', [boundary('constraint', 'EU hosting')], 400);

    await waitFor(() => expect(stored.state.reads).toBeGreaterThan(0));
    expect(screen.getByRole('heading', { name: 'No documents yet' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy context for AI' })).not.toBeInTheDocument();
  });
});

describe('marking a document as outdated', () => {
  it('is stored at once, announced and shown everywhere, and can be taken back', async () => {
    const { fake } = await start(sample(), 'Brief');
    const { id, version } = fake.byName('Brief');

    await click('Mark as outdated');

    const back = await screen.findByRole('button', { name: 'Mark as current' });
    expect(back).toHaveFocus();
    expect(screen.getByText('Marked as outdated.')).toHaveAttribute('role', 'status');
    expect(screen.getByText('This document is outdated and disregarded in contexts.')).toBeInTheDocument();
    expect(screen.getByText(/^Last changed/)).toHaveTextContent(/^Last changed 27 Dec 2026, \d\d:\d\d by Jana Nováková$/);
    expect(within(menu()).getByRole('link', { name: 'Brief outdated' })).toBeInTheDocument();
    // The texts are the same, so their version is too
    expect(fake.byName('Brief')).toMatchObject({ state: 'outdated', version });
    expect(fake.state.sent).toEqual([{ action: 'mark', documentId: id, body: { state: 'outdated' } }]);

    await userEvent.click(back);
    expect(await screen.findByText('Marked as current.')).toBeInTheDocument();
    expect(within(menu()).getByRole('link', { name: 'Brief' })).toBeInTheDocument();
    expect(fake.byName('Brief').state).toBe('current');
  });

  it('is one action when pressed repeatedly', async () => {
    const { fake } = await start(sample(), 'Brief');
    const release = fake.hold();

    await userEvent.dblClick(await screen.findByRole('button', { name: 'Mark as outdated' }));
    release();

    await screen.findByRole('button', { name: 'Mark as current' });
    expect(sentActions(fake)).toEqual(['mark']);
  });

  it('says so when it fails, and nothing changes', async () => {
    const { fake } = await start(sample(), 'Brief');
    fake.fail('mark', 'offline');

    await click('Mark as outdated');

    expect(await screen.findByText('The document was not marked')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark as outdated' })).toBeInTheDocument();
  });

  it('shows that someone else deleted the document meanwhile', async () => {
    const { fake } = await start(sample(), 'Brief');
    fake.byOther.remove('Brief');

    await click('Mark as outdated');

    expect(await screen.findByRole('alert')).toHaveTextContent('Someone deleted this document.');
  });

  it('does not refuse the save of someone who is editing the texts', async () => {
    const { fake } = await edit('Glossary');
    fake.byOther.mark('Glossary', 'outdated');
    await enter(await contentField(), 'Draft');

    await click('Save');

    await waitFor(() => expect(fake.byName('Glossary')).toMatchObject({ content: 'Draft', state: 'outdated' }));
    await click('Close');
    expect(await screen.findByRole('button', { name: 'Mark as current' })).toBeInTheDocument();
  });

  it('never puts the version of texts saved by someone else beside the old texts', async () => {
    const { fake } = await start(sample(), 'Requirements');
    fake.byOther.save('Requirements', { content: 'Version 3' });

    await click('Mark as outdated');

    expect(await screen.findByText('Version 3')).toBeInTheDocument();
    await click('Edit');
    expect(await contentField()).toHaveValue('Version 3');
  });
});

describe('moving a document', () => {
  const move = (fake: ReturnType<typeof documentsServer>, name: string, toIndex: number) => {
    const fromIndex = fake.names().indexOf(name);
    act(() => sortable.root?.onMove({ id: fake.byName(name).id, fromIndex, toIndex }));
  };
  const menuNames = () =>
    within(within(menu()).getAllByRole('list')[1])
      .getAllByRole('link')
      .map((link) => link.textContent);

  it('shows the new order at once, also in the menu, and stops dragging until it is stored', async () => {
    const { fake } = await start();
    const { id } = fake.byName('Glossary');
    const { version } = fake.state;
    const release = fake.hold();

    move(fake, 'Glossary', 0);

    await waitFor(() => expect(overviewNames()).toEqual(['Glossary', 'Brief', 'Requirements']));
    expect(menuNames()).toEqual(['Glossary', 'Brief', 'Requirements']);
    await waitFor(() => expect(sortable.root?.disabled).toBe(true));
    release();
    await waitFor(() => expect(sortable.root?.disabled).toBe(false));
    expect(fake.names()).toEqual(['Glossary', 'Brief', 'Requirements']);
    expect(fake.state.sent).toEqual([{ action: 'move', documentId: id, body: { position: 1, version } }]);
  });

  it('gives focus back to the handle that moved', async () => {
    const { fake } = await start();
    // The browser drops focus when it inserts the row elsewhere
    act(() => (document.activeElement as HTMLElement | null)?.blur());

    move(fake, 'Glossary', 0);

    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Glossary' })).toHaveFocus());
  });

  it('is refused after someone else changed the list, and shows the stored order', async () => {
    const { fake } = await start();
    fake.byOther.add('Constraints');

    move(fake, 'Glossary', 0);

    expect(await screen.findByText('The document was not moved')).toBeInTheDocument();
    expect(screen.getByText(/The list now shows their changes/)).toBeInTheDocument();
    await waitFor(() => expect(overviewNames()).toEqual(['Brief', 'Requirements', 'Glossary', 'Constraints']));
  });

  it('puts the order back when it fails', async () => {
    const { fake } = await start();
    fake.fail('move', 'offline');

    move(fake, 'Glossary', 0);

    expect(await screen.findByText('The order was put back. Try again.')).toBeInTheDocument();
    expect(overviewNames()).toEqual(['Brief', 'Requirements', 'Glossary']);
  });

  it('works right after a document was added, with the new version of the list', async () => {
    const { fake } = await start([storedDocument('Brief')], 'new');
    await userEvent.type(await nameField(), 'Notes{Enter}');
    await heading('Notes');
    await userEvent.click(within(menu()).getByRole('link', { name: 'Documents' }));
    await heading('Documents');
    await waitFor(() => expect(overviewNames()).toEqual(['Brief', 'Notes']));

    move(fake, 'Notes', 0);

    await waitFor(() => expect(fake.names()).toEqual(['Notes', 'Brief']));
  });
});
