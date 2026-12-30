import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { SortableTreeRootProps } from '@/components/ui/SortableTree';
import type { components } from '@/lib/api/schema';
import { boundariesServer, boundary } from '@/test/boundariesServer';
import { documentsServer, storedDocument } from '@/test/documentsServer';
import { anonymousUser, currentUser, defaultEstimationModel, defaultWarrantyModel, problem, projectList, server } from '@/test/msw';
import { goToSection } from '@/test/projectMenu';
import { renderWithRouter } from '@/test/renderWithRouter';
import type { LinkedRisks } from '@/test/risksServer';
import type { Boundary, BoundaryType } from './api';

// jsdom has no layout, so a drag cannot run here (the SortableTree stories drag in a browser).
// The real tree renders; this only records its props, so a test can make the drop happen
const tree = vi.hoisted(() => ({ root: undefined as SortableTreeRootProps | undefined }));
vi.mock('@/components/ui/SortableTree', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui/SortableTree')>();
  const { createElement } = await import('react');
  function RecordingRoot(props: SortableTreeRootProps) {
    tree.root = props;
    return createElement(actual.SortableTree.Root, props);
  }
  return { ...actual, SortableTree: { ...actual.SortableTree, Root: RecordingRoot } };
});

// A request without an answer is repeated at once instead of after seconds
vi.mock('@/lib/api/idempotency', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/idempotency')>()),
  repeatDelays: [0, 0],
}));

const projectId = '0193f0b6-0000-7000-8000-000000000001';
const path = `/projects/${projectId}/boundaries`;
const project: components['schemas']['ProjectModel'] = { id: projectId, name: 'Shop', version: 'v1', estimation: defaultEstimationModel, ...defaultWarrantyModel };
const tooLong = 'x'.repeat(512);

const brief = storedDocument('Brief');
const oldNotes = storedDocument('Old notes', { state: 'outdated' });

/** Two constraints, three assumptions and no exclusion */
const sample = () => [
  boundary('constraint', 'EU hosting', { description: 'The law asks for it.\n\nAnd the client.', sourceDocumentId: brief.id }),
  boundary('constraint', 'Two languages'),
  boundary('assumption', 'Texts supplied', { description: 'By May', sourceDocumentId: oldNotes.id }),
  boundary('assumption', 'One currency'),
  boundary('assumption', 'No import'),
];

interface StartOptions {
  documents?: ReturnType<typeof storedDocument>[];
  ready?: boolean;
  hash?: string;
  risks?: LinkedRisks;
  /** The boundaries are not answered before it */
  gate?: Promise<void>;
}

async function start(items: readonly Boundary[] = [], { documents = [brief, oldNotes], ready = true, hash = '', risks, gate }: StartOptions = {}) {
  const docs = documentsServer(documents);
  const fake = boundariesServer(items, () => docs.state.documents.map(({ id }) => id), risks);
  const api = { projectStatus: 200 };
  server.use(
    currentUser(),
    projectList(),
    http.get('*/api/projects/:id', () => (api.projectStatus === 200 ? HttpResponse.json(project) : problem(api.projectStatus))),
    // Without an answer, the next handler gives it
    http.get('*/api/projects/:id/boundaries', async () => void (await gate)),
    ...docs.handlers,
    ...fake.handlers,
  );
  const app = renderWithRouter(routeTree, { initialPath: path + hash });
  // With a gate, the page appears only when the router stops waiting for the loader, after one second
  await screen.findByRole('heading', { level: 1, name: 'Shop' }, { timeout: 3000 });
  if (ready) {
    await screen.findByRole('button', { name: 'Constraints' });
  }
  return { ...app, fake, docs, api };
}

// jsdom knows no container queries, so the actions of wide rows count as hidden, and focus goes to the menu of narrow ones
const action = (name: string) => screen.getByRole('button', { name, hidden: true });
const click = (name: string) => userEvent.click(action(name));
const handleOf = (name: string) => screen.getByRole('button', { name: `Move ${name}` });
const textInput = (name: string) => screen.getByRole('textbox', { name: `Text of ${name}` });
const newInput = (noun = 'constraint') => screen.getByRole('textbox', { name: `New ${noun}` });
const groupToggle = (name: string) => screen.getByRole('button', { name });

/** The texts on screen in one group */
const shown = (group = 'Constraints') =>
  within(screen.queryByRole('list', { name: group }) ?? document.createElement('div'))
    .queryAllByRole('button', { name: /^Edit / })
    .map((button) => button.textContent);

async function edit(name: string, next: string) {
  await userEvent.click(screen.getByRole('button', { name: `Edit ${name}` }));
  await userEvent.clear(textInput(name));
  if (next !== '') {
    await userEvent.type(textInput(name), next);
  }
}

/** Chooses a group in the row's menu */
async function moveTo(name: string, group: string) {
  await click(`Move ${name} to…`);
  await userEvent.click(await screen.findByRole('menuitem', { name: `Move to ${group}` }));
}

async function undo(title: string) {
  await userEvent.click(screen.getByRole('button', { name: /^Undo delete/ }));
  await userEvent.click(await screen.findByRole('menuitem', { name: title }));
}

/** Further apart than two clicks that were meant as one */
const pause = () => new Promise((resolve) => setTimeout(resolve, 320));

/** What the tree reports after a drag or a keyboard move */
const drop = (fake: ReturnType<typeof boundariesServer>, text: string, type: BoundaryType, after: string | null) =>
  act(() =>
    tree.root?.onMove({ id: fake.byText(text).id, groupId: type, parentId: null, afterId: after === null ? null : fake.byText(after).id }),
  );

beforeEach(() => {
  window.localStorage.clear();
  tree.root = undefined;
});

describe('User Story 1: listing boundaries', () => {
  it('gives the focus to its heading when a link asks for it', async () => {
    const { router } = await start(sample());
    await screen.findByRole('heading', { level: 2, name: 'Boundaries' });

    await act(() => router.navigate({ to: '/projects/$projectId/documents', params: { projectId } }));
    await act(() => router.navigate({ to: '/projects/$projectId/boundaries', params: { projectId }, state: { focusHeading: true } }));

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Boundaries' })).toHaveFocus());
  });

  it('shows the three groups with count, explanation and an action, also when empty', async () => {
    await start(sample());

    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Constraints', 'Assumptions', 'Exclusions']);
    expect(shown()).toEqual(['EU hosting', 'Two languages']);
    expect(shown('Assumptions')).toEqual(['Texts supplied', 'One currency', 'No import']);
    expect(['2 constraints', '3 assumptions', 'No exclusions yet'].map((text) => screen.getByText(text))).toHaveLength(3);
    expect(screen.getByText('What we will not do.')).toBeInTheDocument();
    expect(action('Add exclusion')).toBeInTheDocument();
  });

  it('adds a list by keyboard without waiting for the server', async () => {
    const { fake } = await start(sample());
    const release = fake.hold();

    await click('Add constraint');
    expect(newInput()).toHaveFocus();
    await userEvent.keyboard('One{Enter}Two{Enter}');

    expect(newInput()).toHaveFocus();
    expect(newInput()).toHaveValue('');
    expect(shown()).toEqual(['EU hosting', 'Two languages', 'One', 'Two']);
    // Only the text of a boundary that is not stored can be changed
    ['Delete One', 'Details of One', 'Move One to…'].forEach((name) => expect(action(name)).toHaveAttribute('aria-disabled', 'true'));
    release();

    await waitFor(() => expect(fake.texts('constraint')).toEqual(['EU hosting', 'Two languages', 'One', 'Two']));
    await waitFor(() => expect(action('Delete One')).not.toHaveAttribute('aria-disabled', 'true'));
    expect(newInput()).toHaveFocus();
  });

  it('closes an empty input and stores nothing; Escape drops the text, leaving stores it', async () => {
    const { fake } = await start();
    await click('Add exclusion');
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(action('Add exclusion')).toHaveFocus();

    await click('Add exclusion');
    await userEvent.keyboard('Dropped{Escape}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(fake.state.sent).toHaveLength(0);

    await click('Add exclusion');
    await userEvent.keyboard('Kept');
    await userEvent.click(screen.getByRole('heading', { level: 1 }));
    await waitFor(() => expect(fake.texts('exclusion')).toEqual(['Kept']));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('adds a pasted list in one request, without its marks, and is ready for the next text', async () => {
    const { fake } = await start(sample());
    await click('Add exclusion');
    await userEvent.paste('- SEO\n\n- Data migration\r\n- Training\n');

    expect(shown('Exclusions')).toEqual(['SEO', 'Data migration', 'Training']);
    expect(newInput('exclusion')).toHaveFocus();
    expect(newInput('exclusion')).toHaveValue('');
    await waitFor(() => expect(fake.texts('exclusion')).toEqual(['SEO', 'Data migration', 'Training']));
    expect(fake.actions()).toEqual(['add']);
  });

  it('puts one pasted line into the input, and joins several in a text that is edited', async () => {
    const { fake } = await start(sample());
    await click('Add exclusion');
    await userEvent.paste('\n  SEO  \n');
    expect(newInput('exclusion')).toHaveValue('SEO');
    await userEvent.keyboard('{Enter}{Enter}');

    await userEvent.click(screen.getByRole('button', { name: 'Edit Two languages' }));
    await userEvent.clear(textInput('Two languages'));
    await userEvent.paste('Two\nlanguages');
    await userEvent.keyboard(' only{Enter}');
    await waitFor(() => expect(fake.texts('constraint')).toContain('Two languages only'));
  });

  it('keeps a pasted text that is too long at the end, and stores it there once it is shortened', async () => {
    const { fake } = await start();
    await click('Add exclusion');
    await userEvent.paste(`SEO\n${tooLong}\nTraining`);
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(fake.texts('exclusion')).toEqual(['SEO', 'Training']));
    expect(shown('Exclusions')).toEqual(['SEO', 'Training', tooLong]);
    const row = within(screen.getByRole('list', { name: 'Exclusions' }));
    expect(row.getByText(/12 characters too long/)).toBeInTheDocument();
    expect(row.queryByRole('button', { name: /^Retry/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: `Edit ${tooLong}` }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Short' } });
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(fake.texts('exclusion')).toEqual(['SEO', 'Training', 'Short']));
    expect(screen.queryByText('Not saved.')).not.toBeInTheDocument();
  });

  it('adds nothing when a pasted list does not fit, and says how many still do', async () => {
    const { fake } = await start(Array.from({ length: 498 }, (_, index) => boundary('assumption', `Assumption ${index}`)));
    await click('Add exclusion');
    await userEvent.paste('One\nTwo\nThree');

    expect(screen.getByRole('alert')).toHaveTextContent('A project can have at most 500 boundaries. You can still add 2.');
    expect(shown('Exclusions')).toEqual([]);
    expect(fake.state.sent).toHaveLength(0);
  }, 20_000);

  it('keeps a pasted list of unknown outcome together, with one message, and never stores it twice', async () => {
    const { fake } = await start();
    fake.fail('add', 'lost', 'offline', 'offline');
    await click('Add exclusion');
    await userEvent.paste('SEO\nTraining');
    await userEvent.keyboard('{Enter}');

    expect(await screen.findByText('These 2 boundaries may not be saved.')).toBeInTheDocument();
    expect(screen.queryByText('Not saved.')).not.toBeInTheDocument();
    await click('Retry all 2');

    await waitFor(() => expect(screen.queryByText('These 2 boundaries may not be saved.')).not.toBeInTheDocument());
    expect(fake.texts('exclusion')).toEqual(['SEO', 'Training']);
    expect(shown('Exclusions')).toEqual(['SEO', 'Training']);
    expect(document.activeElement).not.toBe(document.body);
  });

  it('gives each text of a refused list its own Retry and Discard', async () => {
    const { fake } = await start();
    fake.fail('add', { status: 409, code: 'ProjectBusy' });
    await click('Add exclusion');
    await userEvent.paste('SEO\nTraining');
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(screen.getAllByText('Not saved.')).toHaveLength(2));
    await click('Discard the text of SEO');
    await click('Retry the text of Training');

    await waitFor(() => expect(fake.texts('exclusion')).toEqual(['Training']));
    expect(shown('Exclusions')).toEqual(['Training']);
  });

  it('edits in place; Escape and an empty text bring the old one back', async () => {
    const { fake } = await start(sample());
    await edit('Two languages', 'Three languages{Enter}');
    expect(shown()).toEqual(['EU hosting', 'Three languages']);
    expect(screen.getByRole('button', { name: 'Edit Three languages' })).toHaveFocus();
    await waitFor(() => expect(fake.texts('constraint')).toContain('Three languages'));

    await edit('EU hosting', 'Nothing{Escape}');
    await edit('EU hosting', '{Enter}');
    expect(await screen.findByText('A text is required')).toBeInTheDocument();
    expect(shown()).toEqual(['EU hosting', 'Three languages']);
    expect(fake.actions()).toEqual(['text']);
  });

  it('keeps a text open that is too long, and does not hide it', async () => {
    const { fake } = await start(sample());
    await userEvent.click(screen.getByRole('button', { name: 'Edit EU hosting' }));
    fireEvent.change(textInput('EU hosting'), { target: { value: tooLong } });
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('12 characters too long. A boundary can have at most 500.');

    await userEvent.click(groupToggle('Constraints'));
    expect(await screen.findByText('Finish the open text first')).toBeInTheDocument();
    expect(textInput('EU hosting')).toHaveValue(tooLong);
    expect(fake.state.sent).toHaveLength(0);
  });

  it('deletes at once, moves focus, and undoes in any order, also after visiting another section', async () => {
    const { fake } = await start(sample());
    await click('Delete Texts supplied');
    expect(shown('Assumptions')).toEqual(['One currency', 'No import']);
    await waitFor(() => expect(handleOf('One currency')).toHaveFocus());
    await pause();
    await click('Delete No import');
    await waitFor(() => expect(handleOf('One currency')).toHaveFocus());
    await pause();
    await click('Delete One currency');
    await waitFor(() => expect(action('Add assumption')).toHaveFocus());
    expect(screen.getByText('No assumptions yet')).toBeInTheDocument();

    await goToSection('Documents');
    await screen.findByRole('heading', { level: 2, name: 'Documents' });
    await goToSection('Boundaries');
    await screen.findByRole('button', { name: 'Undo delete (3)' });
    await undo('"No import"');
    await undo('"Texts supplied"');
    await undo('"One currency"');

    await waitFor(() => expect(fake.texts('assumption')).toEqual(['Texts supplied', 'One currency', 'No import']));
    await waitFor(() => expect(handleOf('One currency')).toHaveFocus());
    expect(shown('Assumptions')).toEqual(['Texts supplied', 'One currency', 'No import']);
    expect(fake.byText('Texts supplied')).toMatchObject({ description: 'By May', sourceDocumentId: oldNotes.id });
  }, 20_000);

  it('takes a repeated click for one', async () => {
    const { fake } = await start(sample());
    await click('Delete EU hosting');
    await click('Delete Two languages');
    expect(shown()).toEqual(['Two languages']);
    await waitFor(() => expect(fake.actions()).toEqual(['remove']));
  });

  it('remembers what is collapsed after a reload, and adding expands it', async () => {
    const items = sample();
    const { unmount } = await start(items);
    await userEvent.click(groupToggle('Assumptions'));
    await waitFor(() => expect(shown('Assumptions')).toEqual([]));
    unmount();

    await start(items);
    expect(groupToggle('Assumptions')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('3 assumptions')).toBeInTheDocument();

    await click('Add assumption');
    expect(newInput('assumption')).toHaveFocus();
    await waitFor(() => expect(shown('Assumptions')).toHaveLength(3));
  });

  it('keeps a text that someone else changed meanwhile, and loads the latest', async () => {
    const { fake } = await start(sample());
    fake.byOther.edit('Two languages', { text: 'Theirs' });
    await edit('Two languages', 'Mine{Enter}');

    await userEvent.click(await screen.findByRole('button', { name: 'Load latest the text of Mine' }));
    await waitFor(() => expect(shown()).toEqual(['EU hosting', 'Theirs']));
    expect(screen.queryByText('Not saved.')).not.toBeInTheDocument();
  });

  it('keeps the text of a boundary that someone else deleted, and saves it as a new one with everything it had', async () => {
    const { fake } = await start(sample());
    fake.byOther.remove('EU hosting');
    await edit('EU hosting', 'Hosting in the EU{Enter}');

    expect(await screen.findByText(/This boundary was deleted by someone else\. Your text was not saved/)).toBeInTheDocument();
    await click('Save as new boundary');

    await waitFor(() => expect(fake.byText('Hosting in the EU')).toMatchObject({ description: 'The law asks for it.\n\nAnd the client.', sourceDocumentId: brief.id }));
    expect(fake.texts('constraint')).toEqual(['Two languages', 'Hosting in the EU']);
    await waitFor(() => expect(handleOf('Hosting in the EU')).toHaveFocus());
  });

  it('never closes an open input when a new list arrives', async () => {
    const { fake, queryClient } = await start(sample());
    await edit('Two languages', 'Half typ');
    fake.state.items = [...fake.state.items, boundary('constraint', 'From a colleague')];
    await act(() => queryClient.invalidateQueries());

    await waitFor(() => expect(shown()).toContain('From a colleague'));
    expect(textInput('Two languages')).toHaveValue('Half typ');
    expect(textInput('Two languages')).toHaveFocus();
  });

  it('shows an error with a retry when the list cannot be loaded', async () => {
    const fake = boundariesServer(sample());
    fake.state.readStatus = 500;
    server.use(currentUser(), http.get('*/api/projects/:id', () => HttpResponse.json(project)), ...documentsServer([brief, oldNotes]).handlers, ...fake.handlers);
    renderWithRouter(routeTree, { initialPath: path });

    const retry = await screen.findByRole('button', { name: /try again/i });
    fake.state.readStatus = undefined;
    await userEvent.click(retry);
    await waitFor(() => expect(shown()).toHaveLength(2));
  });

  it('waits for a running change when leaving, and asks when a text is not stored', async () => {
    const { fake, router } = await start(sample());
    const release = fake.hold();
    await edit('Two languages', 'Three languages');
    await goToSection('Settings');
    expect(router.state.location.pathname).toBe(path);
    release();
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/settings`));
    expect(fake.texts('constraint')).toContain('Three languages');

    await goToSection('Boundaries');
    await screen.findByRole('button', { name: 'Constraints' });
    fake.fail('text', { status: 400 });
    await edit('EU hosting', 'Lost{Enter}');
    await screen.findByText('Not saved.');
    await goToSection('Settings');
    await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/settings`));
    await goToSection('Boundaries');
    await waitFor(() => expect(shown()).toContain('EU hosting'));
  });

  it('says that the project is gone and keeps the typed text', async () => {
    const { fake, api } = await start(sample());
    api.projectStatus = 404;
    fake.state.readStatus = 404;
    fake.fail('text', { status: 404 });
    await edit('Two languages', 'Three languages{Enter}');

    expect(await screen.findByText(/This project no longer exists/)).toBeInTheDocument();
    expect(screen.getByText('Three languages')).toBeInTheDocument();
  });

  it('waits for the same person after the end of the session', async () => {
    const { fake } = await start(sample());
    server.use(anonymousUser());
    fake.fail('text', { status: 401 });
    await edit('Two languages', 'Three languages{Enter}');

    const banner = await screen.findByRole('region', { name: 'Session ended' });
    expect(shown()).toContain('Three languages');
    server.use(currentUser());
    await userEvent.click(within(banner).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(fake.texts('constraint')).toContain('Three languages'));
  });
});

describe('User Story 2: resolving assumptions', () => {
  it('resolves ten in a row by keyboard: focus goes to the next one, and one message shows at a time', async () => {
    const names = Array.from({ length: 10 }, (_, index) => `Assumption ${index}`);
    const { fake } = await start(names.map((name) => boundary('assumption', name)));

    action('Actions for Assumption 0').focus();
    for (const [index, name] of names.entries()) {
      await userEvent.keyboard('{Enter}');
      // The menu takes the focus a moment after it appears. Before that, Enter would close it again
      await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Move to Constraints' })).toHaveFocus());
      await userEvent.keyboard('{Enter}');
      const next = names[index + 1];
      await waitFor(() => expect(next ? action(`Actions for ${next}`) : action('Add assumption')).toHaveFocus());
      expect(await screen.findByText(`"${name}"`)).toBeInTheDocument();
      await waitFor(() => expect(screen.getAllByText('Moved to Constraints')).toHaveLength(1));
    }

    await waitFor(() => expect(fake.texts('constraint')).toEqual(names));
    expect(shown()).toEqual(names);
  }, 30_000);

  it('goes to the previous row after the last one, and leaves a collapsed group collapsed', async () => {
    const { fake } = await start(sample());
    await userEvent.click(groupToggle('Constraints'));
    await moveTo('No import', 'Constraints');

    await waitFor(() => expect(action('Actions for One currency')).toHaveFocus());
    expect(groupToggle('Constraints')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('3 constraints')).toBeInTheDocument();
    await waitFor(() => expect(fake.texts('constraint')).toEqual(['EU hosting', 'Two languages', 'No import']));
  });

  it('keeps everything a boundary has', async () => {
    const { fake } = await start(sample());
    await moveTo('Texts supplied', 'Exclusions');

    await waitFor(() => expect(fake.byText('Texts supplied')).toMatchObject({ type: 'exclusion', description: 'By May', sourceDocumentId: oldNotes.id }));
    expect(shown('Exclusions')).toEqual(['Texts supplied']);
  });

  it('takes back a refused move from the menu and replaces its message', async () => {
    const { fake } = await start(sample());
    fake.fail('type', { status: 409, code: 'ProjectBusy' });
    await moveTo('One currency', 'Constraints');

    expect(await screen.findByText('"One currency" was not moved')).toBeInTheDocument();
    expect(shown('Assumptions')).toEqual(['Texts supplied', 'One currency', 'No import']);
    await waitFor(() => expect(screen.queryByText('Moved to Constraints')).not.toBeInTheDocument());
  });

  it('drops within a group, into an empty one and into a collapsed one, which expands', async () => {
    const { fake } = await start(sample());
    await drop(fake, 'No import', 'assumption', null);
    await waitFor(() => expect(fake.texts('assumption')).toEqual(['No import', 'Texts supplied', 'One currency']));
    await waitFor(() => expect(handleOf('No import')).toHaveFocus());

    await drop(fake, 'One currency', 'exclusion', null);
    await waitFor(() => expect(fake.texts('exclusion')).toEqual(['One currency']));

    await userEvent.click(groupToggle('Constraints'));
    await drop(fake, 'No import', 'constraint', 'Two languages');
    await waitFor(() => expect(shown()).toEqual(['EU hosting', 'Two languages', 'No import']));
    await waitFor(() => expect(handleOf('No import')).toHaveFocus());
    expect(screen.queryByText(/^Moved to/)).not.toBeInTheDocument();
  });

  it('shows the stored order again when the neighbor of a drop has left', async () => {
    const { fake } = await start(sample());
    const target = fake.byText('Two languages').id;
    fake.byOther.changeType('Two languages', 'exclusion');
    act(() => tree.root?.onMove({ id: fake.byText('No import').id, groupId: 'constraint', parentId: null, afterId: target }));

    expect(await screen.findByText('"No import" was not moved')).toBeInTheDocument();
    await waitFor(() => expect(shown('Exclusions')).toEqual(['Two languages']));
    expect(shown('Assumptions')).toContain('No import');
  });

  it('keeps a text open that someone else moves to another group, and stores it there', async () => {
    const { fake, queryClient } = await start(sample());
    await edit('One currency', 'Two curr');
    fake.byOther.changeType('One currency', 'constraint');
    await act(() => queryClient.invalidateQueries());

    await waitFor(() => expect(screen.getByText('3 constraints')).toBeInTheDocument());
    expect(textInput('One currency')).toHaveValue('Two curr');
    expect(textInput('One currency')).toHaveFocus();
    await userEvent.keyboard('encies{Enter}');
    await waitFor(() => expect(fake.texts('constraint')).toEqual(['EU hosting', 'Two languages', 'Two currencies']));
  });
});

describe('User Story 3: details and source', () => {
  const box = (name: string) => screen.findByRole('textbox', { name: `Description of ${name}` });
  const source = (name: string) => screen.findByRole('combobox', { name: `Source of ${name}` });
  const choose = async (name: string, option: string | RegExp) => {
    await userEvent.click(await source(name));
    await userEvent.click(await screen.findByRole('option', { name: option }));
  };

  it('stores a description on Escape and shows it from the icon', async () => {
    const { fake } = await start(sample());
    await click('Details of Two languages');
    expect(await box('Two languages')).toHaveFocus();
    await userEvent.keyboard('Czech and English{Escape}');

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await waitFor(() => expect(action('Actions for Two languages')).toHaveFocus());
    await waitFor(() => expect(fake.byText('Two languages').description).toBe('Czech and English'));
    await userEvent.click(screen.getByRole('button', { name: 'Show the description of Two languages' }));
    expect(await screen.findByText('Czech and English')).toBeInTheDocument();
  });

  it('links every source by its name and marks an outdated one', async () => {
    await start(sample());
    expect(await screen.findByRole('link', { name: 'Source: Brief' })).toHaveAttribute('href', `/projects/${projectId}/documents/${brief.id}`);
    const row = screen.getByRole('link', { name: 'Source: Old notes' }).closest<HTMLElement>('[data-part="source"]');
    expect(row).toHaveTextContent('Outdated');
  });

  it('offers all documents, stores a choice at once and removes it again', async () => {
    const { fake } = await start(sample());
    await click('Details of Two languages');
    await userEvent.click(await source('Two languages'));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['No source', 'Brief', 'Old notes Outdated']);
    await userEvent.click(screen.getByRole('option', { name: /Brief/ }));
    await waitFor(() => expect(fake.byText('Two languages').sourceDocumentId).toBe(brief.id));

    await choose('Two languages', 'No source');
    await waitFor(() => expect(fake.byText('Two languages').sourceDocumentId).toBeNull());
    expect(screen.queryAllByRole('link', { name: 'Source: Brief' })).toHaveLength(1);
  });

  it('says that there are no documents yet', async () => {
    await start([boundary('constraint', 'Two languages')], { documents: [] });
    await click('Details of Two languages');
    expect(await screen.findByText(/This project has no documents yet/)).toBeInTheDocument();
  });

  it('stays usable when the documents cannot be loaded', async () => {
    const docs = documentsServer([brief, oldNotes]);
    const fake = boundariesServer(sample());
    docs.fail('list', ...Array.from({ length: 4 }, () => ({ status: 400 })));
    server.use(currentUser(), projectList(), http.get('*/api/projects/:id', () => HttpResponse.json(project)), ...docs.handlers, ...fake.handlers);
    renderWithRouter(routeTree, { initialPath: path });
    await screen.findByRole('button', { name: 'Constraints' });

    expect(screen.getAllByRole('link', { name: 'Source: Source document' })).toHaveLength(2);
    await click('Details of Two languages');
    expect(await screen.findByText(/The documents could not be loaded/)).toBeInTheDocument();
    await waitFor(async () => {
      const retry = screen.queryByRole('button', { name: /try again/i });
      if (retry) {
        await userEvent.click(retry);
      }
      expect(screen.getByRole('link', { name: 'Source: Brief' })).toBeInTheDocument();
    }, { timeout: 5000 });
  });

  it('takes back a source that someone deleted meanwhile, and offers the documents that exist', async () => {
    const { fake, docs } = await start(sample());
    await click('Details of Two languages');
    await source('Two languages');
    docs.byOther.remove('Brief');
    await choose('Two languages', /Brief/);

    expect(await screen.findByText('The source of "Two languages" was not changed')).toBeInTheDocument();
    expect(screen.getByText('The document no longer exists.')).toBeInTheDocument();
    expect(await source('Two languages')).toHaveTextContent('No source');
    await waitFor(() => expect(docs.state.reads.list).toBeGreaterThan(1));
    expect(fake.byText('Two languages').sourceDocumentId).toBeNull();
  });

  it('loads both lists again, once, when a source is not among the documents', async () => {
    const { fake, docs } = await start([boundary('constraint', 'Unknown', { sourceDocumentId: '0193f0f0-0000-7000-8000-ffffffffffff' })]);

    expect(await screen.findByRole('link', { name: 'Source: Source document' })).toBeInTheDocument();
    await waitFor(() => expect(docs.state.reads.list).toBe(2));
    await pause();
    expect(docs.state.reads.list).toBe(2);
    expect(fake.state.reads).toBeLessThanOrEqual(3);
  });

  it('says when an undo brought a boundary back without its source', async () => {
    const { fake, docs } = await start(sample());
    await click('Delete EU hosting');
    await waitFor(() => expect(fake.actions()).toEqual(['remove']));
    docs.byOther.remove('Brief');
    await undo('"EU hosting"');

    expect(await screen.findByText('Its source document no longer exists.')).toBeInTheDocument();
    expect(fake.byText('EU hosting').sourceDocumentId).toBeNull();
  });

  it('keeps a description over the limit open while a source is stored, and leaving asks', async () => {
    const { fake } = await start(sample());
    await click('Details of Two languages');
    fireEvent.change(await box('Two languages'), { target: { value: 'x'.repeat(5001) } });
    await choose('Two languages', /Brief/);
    await waitFor(() => expect(fake.byText('Two languages').sourceDocumentId).toBe(brief.id));
    expect(await box('Two languages')).toBeInvalid();

    await goToSection('Settings');
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(fake.actions()).toEqual(['source']);
  });

  it('keeps a description over a newer one, and loads the latest', async () => {
    const { fake } = await start(sample());
    fake.byOther.edit('Two languages', { description: 'Theirs' });
    await click('Details of Two languages');
    await userEvent.keyboard('Mine{Escape}');

    await userEvent.click(await screen.findByRole('button', { name: 'Load latest the description of Two languages' }));
    await waitFor(async () => expect(await box('Two languages')).toHaveValue('Theirs'));
  });

  it('keeps a description open that moves to another group while it is typed', async () => {
    const { fake, queryClient } = await start(sample());
    await click('Details of One currency');
    await userEvent.keyboard('Only cr');
    fake.byOther.changeType('One currency', 'constraint');
    await act(() => queryClient.invalidateQueries());

    await waitFor(() => expect(screen.getByText('3 constraints')).toBeInTheDocument());
    expect(await box('One currency')).toHaveValue('Only cr');
    expect(await box('One currency')).toHaveFocus();
    await userEvent.keyboard('owns{Escape}');
    await waitFor(() => expect(fake.byText('One currency')).toMatchObject({ type: 'constraint', description: 'Only crowns' }));
  });
});

describe('Duplicating', () => {
  it('puts the copy below the original with its text open and selected, and stores what is typed over it', async () => {
    const { fake } = await start(sample());
    await click('Duplicate EU hosting');
    const input = textInput('EU hosting') as HTMLTextAreaElement;
    expect(input).toHaveFocus();
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 'EU hosting'.length]);
    await userEvent.keyboard('EU backups{Enter}');

    expect(shown()).toEqual(['EU hosting', 'EU backups', 'Two languages']);
    expect(await screen.findByText('Duplicated "EU hosting"')).toBeInTheDocument();
    await waitFor(() => expect(fake.texts('constraint')).toEqual(['EU hosting', 'EU backups', 'Two languages']));
    expect(fake.byText('EU backups')).toMatchObject({ description: 'The law asks for it.\n\nAnd the client.', sourceDocumentId: brief.id });
  });

  it('works from the menu, and Escape keeps the copy as it is', async () => {
    const { fake } = await start(sample());
    await click('Actions for No import');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Duplicate' }));
    await waitFor(() => expect(textInput('No import')).toHaveFocus());
    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(shown('Assumptions')).toEqual(['Texts supplied', 'One currency', 'No import', 'No import']);
    await waitFor(() => expect(fake.texts('assumption')).toEqual(shown('Assumptions')));
    expect(fake.actions()).toEqual(['duplicate']);
  });

  it('makes one copy for a double click, and another one later', async () => {
    const { fake } = await start(sample());
    const release = fake.hold();
    await userEvent.dblClick(action('Duplicate Two languages'));
    release();
    await waitFor(() => expect(fake.texts('constraint')).toEqual(['EU hosting', 'Two languages', 'Two languages']));
    expect(fake.actions()).toEqual(['duplicate']);

    await userEvent.keyboard('{Escape}');
    await click('Duplicate EU hosting');
    await waitFor(() => expect(fake.texts('constraint')).toEqual(['EU hosting', 'EU hosting', 'Two languages', 'Two languages']));
  });

  it('says why nothing was copied', async () => {
    const { fake } = await start(sample());
    fake.fail('duplicate', { status: 400, code: 'BoundaryLimitReached' });
    await click('Duplicate Two languages');

    expect(await screen.findByText('"Two languages" was not duplicated')).toBeInTheDocument();
    expect(screen.getByText('A project can have at most 500 boundaries.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Duplicated "Two languages"')).not.toBeInTheDocument());
    expect(shown()).toEqual(['EU hosting', 'Two languages']);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('keeps the text typed for a copy that was refused, to save it as a new boundary', async () => {
    const { fake } = await start(sample());
    const release = fake.hold();
    fake.fail('duplicate', { status: 409, code: 'ProjectBusy' });
    await click('Duplicate EU hosting');
    await userEvent.keyboard('EU backups');
    release();

    expect(await screen.findByText(/The copy could not be made\./)).toBeInTheDocument();
    expect(screen.queryByText(/deleted by someone else/)).not.toBeInTheDocument();
    await click('Save as new boundary');
    await waitFor(() => expect(fake.byText('EU backups')).toMatchObject({ description: 'The law asks for it.\n\nAnd the client.', sourceDocumentId: brief.id }));
    expect(shown()).toEqual(['EU hosting', 'Two languages', 'EU backups']);
  });

  it('says when someone else has deleted the original', async () => {
    const { fake } = await start(sample());
    fake.byOther.remove('Two languages');
    await click('Duplicate Two languages');

    expect(await screen.findByText('"Two languages" was not duplicated')).toBeInTheDocument();
    expect(screen.getByText('It no longer exists.')).toBeInTheDocument();
    await waitFor(() => expect(shown()).toEqual(['EU hosting']));
  });

  it('keeps the text of the copy open when someone else moves the copy, and does not open it again later', async () => {
    const { fake, queryClient } = await start(sample());
    await click('Duplicate One currency');
    await userEvent.keyboard('Two curr');
    await waitFor(() => expect(fake.texts('assumption')).toHaveLength(4));
    const copyId = fake.state.items.filter(({ text }) => text === 'One currency')[1].id;
    fake.state.items = fake.state.items.map((item) => (item.id === copyId ? { ...item, type: 'constraint' as const } : item));
    await act(() => queryClient.invalidateQueries());

    await waitFor(() => expect(screen.getByText('3 constraints')).toBeInTheDocument());
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('Two curr');
    expect(input).toHaveFocus();
    await userEvent.keyboard('encies{Enter}');
    await waitFor(() => expect(fake.texts('constraint')).toEqual(['EU hosting', 'Two languages', 'Two currencies']));

    await userEvent.click(groupToggle('Constraints'));
    await userEvent.click(groupToggle('Constraints'));
    await waitFor(() => expect(shown()).toContain('Two currencies'));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('waits for the same person after the end of the session', async () => {
    const { fake } = await start(sample());
    server.use(anonymousUser());
    fake.fail('duplicate', { status: 401 });
    await click('Duplicate EU hosting');
    await userEvent.keyboard('EU backups{Enter}');

    const banner = await screen.findByRole('region', { name: 'Session ended' });
    expect(shown()).toEqual(['EU hosting', 'EU backups', 'Two languages']);
    server.use(currentUser());
    await userEvent.click(within(banner).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(fake.texts('constraint')).toEqual(['EU hosting', 'EU backups', 'Two languages']));
  });

  it('does nothing once the project is gone', async () => {
    const { fake, api } = await start(sample());
    api.projectStatus = 404;
    fake.state.readStatus = 404;
    fake.fail('text', { status: 404 });
    await edit('Two languages', 'Three languages{Enter}');
    await screen.findByText(/This project no longer exists/);

    await click('Duplicate EU hosting');
    expect(fake.actions()).not.toContain('duplicate');
    expect(screen.queryByText('Duplicated "EU hosting"')).not.toBeInTheDocument();
  });
});

describe('the address of the assumptions (feature 016)', () => {
  const collapse = () => window.localStorage.setItem(`drozdimate.collapsed-boundaries.${projectId}`, JSON.stringify(['assumption', 'constraint']));

  it.each([
    ['folded', collapse],
    ['unfolded', () => undefined],
  ])('shows the group and focuses its heading while it is %s', async (_state, prepare) => {
    prepare();
    await start(sample(), { hash: '#assumptions' });

    await waitFor(() => expect(groupToggle('Assumptions')).toHaveFocus());
    expect(groupToggle('Assumptions')).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(shown('Assumptions')).toHaveLength(3));
  });

  it('waits for the boundaries, and leaves the other groups as they are', async () => {
    collapse();
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await start(sample(), { hash: '#assumptions', ready: false, gate });
    expect(screen.queryByRole('button', { name: 'Assumptions' })).not.toBeInTheDocument();

    release();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Assumptions' })).toHaveFocus());
    expect(groupToggle('Constraints')).toHaveAttribute('aria-expanded', 'false');
  });

  it('can be folded again', async () => {
    await start(sample(), { hash: '#assumptions' });
    await waitFor(() => expect(groupToggle('Assumptions')).toHaveFocus());
    await userEvent.click(groupToggle('Assumptions'));

    await waitFor(() => expect(shown('Assumptions')).toEqual([]));
    expect(groupToggle('Assumptions')).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('risks linked to boundaries (feature 012)', () => {
  const riskId = '0193f0e0-0000-7000-8000-000000000001';

  it('sends the links of a deleted boundary with the undo', async () => {
    const risks = { unlink: vi.fn(() => [riskId]), relink: vi.fn() };
    const items = sample();
    const { fake } = await start(items, { risks });
    await click('Delete One currency');
    await waitFor(() => expect(fake.actions()).toEqual(['remove']));
    await undo('"One currency"');
    await waitFor(() => expect(fake.actions()).toEqual(['remove', 'restore']));

    const { id } = fake.byText('One currency');
    expect(id).not.toBe(items[3].id);
    expect(risks.relink.mock.calls).toEqual([['boundaryId', riskId, id]]);
  });

  it('opens at the boundary in the address, also in a collapsed group', async () => {
    const items = sample();
    window.localStorage.setItem(`drozdimate.collapsed-boundaries.${projectId}`, JSON.stringify(['assumption']));
    await start(items, { hash: `#boundary-${items[3].id}` });
    await waitFor(() => expect(handleOf('One currency')).toHaveFocus());
    expect(shown('Assumptions')).toContain('One currency');
  });

  it('ignores a boundary in the address that is gone', async () => {
    await start(sample(), { hash: '#boundary-0193f0e0-0000-7000-8000-ffffffffffff' });
    expect(shown()).toEqual(['EU hosting', 'Two languages']);
    expect(document.body).toHaveFocus();
  });
});
