import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { SortableTreeRootProps } from '@/components/ui/SortableTree';
import type { components } from '@/lib/api/schema';
import { boundariesServer, boundary } from '@/test/boundariesServer';
import { documentsServer } from '@/test/documentsServer';
import { anonymousUser, currentUser, defaultEstimationModel, defaultWarrantyModel, problem, projectList, server } from '@/test/msw';
import { goToSection } from '@/test/projectMenu';
import { renderWithRouter } from '@/test/renderWithRouter';
import { risk, risksServer } from '@/test/risksServer';
import { workItem, workItemsServer } from '@/test/workItemsServer';
import type { Boundary, Risk, WorkItem } from './api';
import { riskResponseNoteMaxLength } from './limits';

// jsdom has no layout, so a drag cannot run here (the SortableTree stories drag in a browser, also by keyboard).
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
const path = `/projects/${projectId}/risks`;
const project: components['schemas']['ProjectModel'] = { id: projectId, name: 'Shop', version: 'v1', estimation: defaultEstimationModel, ...defaultWarrantyModel };
const tooLong = 'x'.repeat(512);

const sample = () => [
  risk('Bank is late', { description: 'They have one person.\n\nOn holiday in May.' }),
  risk('Texts are late'),
  risk('Someone leaves'),
];

const integrations = { id: '0193f0d0-0000-7000-8000-0000000000a1', name: 'Integrations' };

/** A work item that is expected to take exactly `effort` */
const estimated = (name: string, effort: number, parentId: string | null = null): WorkItem => ({
  ...workItem(name, integrations.id, parentId),
  estimate: { optimistic: effort, mostLikely: effort, pessimistic: effort },
});

interface StartOptions {
  ready?: boolean;
  workItems?: readonly WorkItem[];
  boundaries?: readonly Boundary[];
  /** Before the page opens */
  prepare?: (servers: { items: ReturnType<typeof workItemsServer>; boundaries: ReturnType<typeof boundariesServer> }) => void;
  hash?: string;
}

async function start(initial: readonly Risk[] = [], { ready = true, workItems = [], boundaries = [], prepare, hash = '' }: StartOptions = {}) {
  const linked: { items?: ReturnType<typeof workItemsServer>; boundaries?: ReturnType<typeof boundariesServer> } = {};
  const fake = risksServer(initial, {
    workItemIds: () => linked.items?.state.items.map(({ id }) => id) ?? [],
    boundaryIds: () => linked.boundaries?.state.items.map(({ id }) => id) ?? [],
  });
  const itemsFake = (linked.items = workItemsServer(workItems, fake));
  const boundariesFake = (linked.boundaries = boundariesServer(boundaries, undefined, fake));
  prepare?.({ items: itemsFake, boundaries: boundariesFake });
  const api = { projectStatus: 200 };
  server.use(
    currentUser(),
    projectList(),
    http.get('*/api/projects/:id', () => (api.projectStatus === 200 ? HttpResponse.json(project) : problem(api.projectStatus))),
    http.get('*/api/projects/:id/areas', () =>
      HttpResponse.json({
        version: 'list-v1',
        shareTotal: 100,
        sharesComplete: true,
        items: [{ ...integrations, description: '', targetWorkloadShare: 100, position: 1, version: 'a1' }],
      }),
    ),
    ...documentsServer().handlers,
    ...itemsFake.handlers,
    ...boundariesFake.handlers,
    ...fake.handlers,
  );
  const app = renderWithRouter(routeTree, { initialPath: path + hash });
  await screen.findByRole('heading', { level: 1, name: 'Shop' });
  if (ready) {
    await screen.findByText('What may happen during the project and would cost extra effort.');
  }
  return { ...app, fake, api, items: itemsFake, boundaries: boundariesFake };
}

// jsdom knows no container queries, so the actions of wide rows count as hidden, and focus goes to the menu of narrow ones
const action = (name: string) => screen.getByRole('button', { name, hidden: true });
const click = (name: string) => userEvent.click(action(name));
const handleOf = (name: string) => screen.getByRole('button', { name: `Move ${name}` });
const textInput = (name: string) => screen.getByRole('textbox', { name: `Text of ${name}` });
const newInput = () => screen.getByRole('textbox', { name: 'New risk' });
const box = (name: string) => screen.findByRole('textbox', { name: `Description of ${name}` });

/** The texts on screen */
const shown = () =>
  within(screen.queryByRole('list', { name: 'Risks' }) ?? document.createElement('div'))
    .queryAllByRole('button', { name: /^Edit / })
    .map((button) => button.textContent);

async function edit(name: string, next: string) {
  await userEvent.click(screen.getByRole('button', { name: `Edit ${name}` }));
  await userEvent.clear(textInput(name));
  if (next !== '') {
    await userEvent.type(textInput(name), next);
  }
}

async function undo(title: string) {
  await userEvent.click(screen.getByRole('button', { name: /^Undo delete/ }));
  await userEvent.click(await screen.findByRole('menuitem', { name: title }));
}

/** Further apart than two clicks that were meant as one */
const pause = () => new Promise((resolve) => setTimeout(resolve, 320));

/** What the tree reports after a drag or a keyboard move */
const drop = (fake: ReturnType<typeof risksServer>, text: string, after: string | null) =>
  act(() => tree.root?.onMove({ id: fake.byText(text).id, groupId: 'risks', parentId: null, afterId: after === null ? null : fake.byText(after).id }));

beforeEach(() => {
  window.localStorage.clear();
  tree.root = undefined;
});

describe('User Story 1: listing risks', () => {
  it('opens at the risk in the address', async () => {
    const items = sample();
    await start(items, { hash: `#risk-${items[1].id}` });
    await waitFor(() => expect(handleOf('Texts are late')).toHaveFocus());
  });

  it.each(['#risk-0193f0e9-0000-7000-8000-ffffffffffff', '#risk-', '#item-x'])('ignores the address part %s', async (hash) => {
    await start(sample(), { hash });
    expect(shown()).toHaveLength(3);
    expect(document.body).toHaveFocus();
  });

  it('gives the focus to its heading when a link asks for it', async () => {
    const { router } = await start(sample());
    await screen.findByRole('heading', { level: 2, name: 'Risks' });

    await act(() => router.navigate({ to: '/projects/$projectId/documents', params: { projectId } }));
    await act(() => router.navigate({ to: '/projects/$projectId/risks', params: { projectId }, state: { focusHeading: true } }));

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Risks' })).toHaveFocus());
  });

  it('explains an empty list and starts the first risk from it', async () => {
    const { fake } = await start();
    expect(screen.getByRole('region', { name: 'No risks yet' })).toHaveTextContent('Ask yourself: the project went badly, so what was the reason?');

    await click('Add risk');
    expect(newInput()).toHaveFocus();
    expect(newInput()).toHaveAttribute('placeholder', 'Because of …, … may happen, which means …');
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('region', { name: 'No risks yet' })).toBeInTheDocument();
    expect(action('Add risk')).toHaveFocus();

    await click('Add risk');
    await userEvent.keyboard('Bank is late{Enter}');
    expect(newInput()).toHaveFocus();
    expect(shown()).toEqual(['Bank is late']);
    await waitFor(() => expect(fake.texts()).toEqual(['Bank is late']));
    expect(screen.queryByRole('region', { name: 'No risks yet' })).not.toBeInTheDocument();
  });

  it('adds a list by keyboard without waiting for the server', async () => {
    const { fake } = await start(sample());
    const release = fake.hold();
    await click('Add risk');
    await userEvent.keyboard('One{Enter}Two{Enter}Three{Enter}{Enter}');

    expect(shown().slice(3)).toEqual(['One', 'Two', 'Three']);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(action('Add risk')).toHaveFocus();
    // Only the text of a risk that is not stored can be changed
    ['Delete One', 'Details of One', 'Duplicate One'].forEach((name) => expect(action(name)).toHaveAttribute('aria-disabled', 'true'));
    release();
    await waitFor(() => expect(fake.texts().slice(3)).toEqual(['One', 'Two', 'Three']));
  });

  it('adds a pasted list in one request, without its marks', async () => {
    const { fake } = await start();
    await click('Add risk');
    await userEvent.paste('- One\n\n- Two\r\n• Three\n* Four\n');

    expect(shown()).toEqual(['One', 'Two', 'Three', 'Four']);
    expect(newInput()).toHaveFocus();
    await waitFor(() => expect(fake.texts()).toEqual(['One', 'Two', 'Three', 'Four']));
    expect(fake.actions()).toEqual(['add']);
  });

  it('adds nothing when a pasted list does not fit, and says how many still do', async () => {
    const { fake } = await start(Array.from({ length: 498 }, (_, index) => risk(`Risk ${index}`)));
    await click('Add risk');
    await userEvent.paste('One\nTwo\nThree');

    expect(screen.getByRole('alert')).toHaveTextContent('A project can have at most 500 risks. You can still add 2.');
    expect(fake.state.sent).toHaveLength(0);
  }, 30_000);

  it('keeps a pasted text that is too long, and stores it once it is shortened', async () => {
    const { fake } = await start();
    await click('Add risk');
    await userEvent.paste(`One\n${tooLong}\nTwo`);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(fake.texts()).toEqual(['One', 'Two']));
    expect(shown()).toEqual(['One', 'Two', tooLong]);
    expect(within(screen.getByRole('list', { name: 'Risks' })).getByText(/12 characters too long/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: `Edit ${tooLong}` }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Short' } });
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(fake.texts()).toEqual(['One', 'Two', 'Short']));
  });

  it('edits in place; Escape and an empty text bring the old one back, a text that is too long stays open', async () => {
    const { fake } = await start(sample());
    await edit('Texts are late', 'Texts never come{Enter}');
    expect(shown()).toEqual(['Bank is late', 'Texts never come', 'Someone leaves']);
    expect(screen.getByRole('button', { name: 'Edit Texts never come' })).toHaveFocus();
    await waitFor(() => expect(fake.texts()).toContain('Texts never come'));

    await edit('Bank is late', 'Nothing{Escape}');
    await edit('Bank is late', '{Enter}');
    expect(await screen.findByText('A text is required')).toBeInTheDocument();
    expect(shown()).toContain('Bank is late');

    await userEvent.click(screen.getByRole('button', { name: 'Edit Someone leaves' }));
    fireEvent.change(textInput('Someone leaves'), { target: { value: tooLong } });
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('12 characters too long. A risk can have at most 500.');
    expect(fake.actions()).toEqual(['text']);
  });

  it('stores a description on Escape and shows it from the icon', async () => {
    const { fake } = await start(sample());
    await click('Details of Texts are late');
    await userEvent.type(await box('Texts are late'), 'The client is busy{Escape}');

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await waitFor(() => expect(action('Actions for Texts are late')).toHaveFocus());
    await waitFor(() => expect(fake.byText('Texts are late').description).toBe('The client is busy'));
    await userEvent.click(screen.getByRole('button', { name: 'Show the description of Texts are late' }));
    expect(await screen.findByText('The client is busy')).toBeInTheDocument();
  });

  it('keeps a description over a newer one, and loads the latest', async () => {
    const { fake } = await start(sample());
    fake.byOther.edit('Texts are late', { description: 'Theirs' });
    await click('Details of Texts are late');
    await userEvent.type(await box('Texts are late'), 'Mine{Escape}');

    await userEvent.click(await screen.findByRole('button', { name: 'Load latest the description of Texts are late' }));
    await waitFor(async () => expect(await box('Texts are late')).toHaveValue('Theirs'));
  });

  it('deletes at once, moves focus, and undoes in any order, also after visiting another section', async () => {
    const { fake } = await start(sample());
    await click('Delete Bank is late');
    expect(shown()).toEqual(['Texts are late', 'Someone leaves']);
    await waitFor(() => expect(handleOf('Texts are late')).toHaveFocus());
    await pause();
    await click('Delete Someone leaves');
    await waitFor(() => expect(handleOf('Texts are late')).toHaveFocus());
    await pause();
    await click('Delete Texts are late');
    await waitFor(() => expect(action('Add risk')).toHaveFocus());
    expect(screen.getByRole('region', { name: 'No risks yet' })).toBeInTheDocument();

    await goToSection('Documents');
    await screen.findByRole('heading', { level: 2, name: 'Documents' });
    await goToSection('Risks');
    await screen.findByRole('button', { name: 'Undo delete (3)' });
    await undo('"Someone leaves"');
    await undo('"Bank is late"');
    await undo('"Texts are late"');

    await waitFor(() => expect(fake.texts()).toEqual(['Bank is late', 'Texts are late', 'Someone leaves']));
    await waitFor(() => expect(handleOf('Texts are late')).toHaveFocus());
    expect(shown()).toEqual(fake.texts());
    expect(fake.byText('Bank is late').description).toBe('They have one person.\n\nOn holiday in May.');
  }, 20_000);

  it('takes a repeated click for one', async () => {
    const { fake } = await start(sample());
    await click('Delete Bank is late');
    await click('Delete Texts are late');
    expect(shown()).toEqual(['Texts are late', 'Someone leaves']);
    await waitFor(() => expect(fake.actions()).toEqual(['remove']));
  });

  it('keeps an undo that no longer fits, and says why', async () => {
    const { fake } = await start(sample());
    await click('Delete Bank is late');
    await waitFor(() => expect(fake.actions()).toEqual(['remove']));
    fake.fail('restore', { status: 400, code: 'RiskLimitReached' });
    await undo('"Bank is late"');

    expect(await screen.findByText(/^A project can have at most 500 risks\./)).toBeInTheDocument();
    expect(shown()).toEqual(['Texts are late', 'Someone leaves']);
    expect(screen.getByRole('button', { name: 'Undo delete (1)' })).toBeInTheDocument();
  });

  it('puts a copy below the original with its text open and selected, once for repeated clicks', async () => {
    const { fake } = await start(sample());
    const release = fake.hold();
    await userEvent.dblClick(action('Duplicate Bank is late'));
    const input = textInput('Bank is late') as HTMLTextAreaElement;
    expect(input).toHaveFocus();
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 'Bank is late'.length]);
    release();
    await userEvent.keyboard('Office is late{Enter}');

    expect(shown()).toEqual(['Bank is late', 'Office is late', 'Texts are late', 'Someone leaves']);
    expect(await screen.findByText('Duplicated "Bank is late"')).toBeInTheDocument();
    await waitFor(() => expect(fake.texts()).toEqual(shown()));
    expect(fake.byText('Office is late').description).toBe('They have one person.\n\nOn holiday in May.');
    expect(fake.actions()).toEqual(['duplicate', 'text']);
  });

  it('moves a risk, keeps the focus on it, and goes back when its neighbor is gone', async () => {
    const { fake } = await start(sample());
    await drop(fake, 'Bank is late', 'Someone leaves');
    await waitFor(() => expect(fake.texts()).toEqual(['Texts are late', 'Someone leaves', 'Bank is late']));
    expect(shown()).toEqual(fake.texts());
    await waitFor(() => expect(handleOf('Bank is late')).toHaveFocus());

    const target = fake.byText('Someone leaves').id;
    fake.byOther.remove('Someone leaves');
    act(() => tree.root?.onMove({ id: fake.byText('Texts are late').id, groupId: 'risks', parentId: null, afterId: target }));
    expect(await screen.findByText('"Texts are late" was not moved')).toBeInTheDocument();
    await waitFor(() => expect(shown()).toEqual(['Texts are late', 'Bank is late']));
  });

  it('keeps a text that someone else changed meanwhile, and loads the latest', async () => {
    const { fake } = await start(sample());
    fake.byOther.edit('Texts are late', { text: 'Theirs' });
    await edit('Texts are late', 'Mine{Enter}');
    await userEvent.click(await screen.findByRole('button', { name: 'Load latest the text of Mine' }));
    await waitFor(() => expect(shown()).toEqual(['Bank is late', 'Theirs', 'Someone leaves']));
  });

  it('keeps the text of a risk that someone else deleted, and saves it as a new one', async () => {
    const { fake } = await start(sample());
    fake.byOther.remove('Bank is late');
    await edit('Bank is late', 'Bank answers late{Enter}');

    expect(await screen.findByText(/This risk was deleted by someone else\. Your text was not saved/)).toBeInTheDocument();
    await click('Save as new risk');
    await waitFor(() => expect(fake.byText('Bank answers late').description).toBe('They have one person.\n\nOn holiday in May.'));
    expect(fake.texts()).toEqual(['Texts are late', 'Someone leaves', 'Bank answers late']);
    await waitFor(() => expect(handleOf('Bank answers late')).toHaveFocus());
  });

  it('never closes an open input when a new list arrives', async () => {
    const { fake, queryClient } = await start(sample());
    await edit('Texts are late', 'Half typ');
    fake.state.items = [risk('From a colleague'), ...fake.state.items];
    await act(() => queryClient.invalidateQueries());

    await waitFor(() => expect(shown()).toContain('From a colleague'));
    expect(textInput('Texts are late')).toHaveValue('Half typ');
    expect(textInput('Texts are late')).toHaveFocus();
  });

  it('shows an error with a retry when the list cannot be loaded', async () => {
    const fake = risksServer(sample());
    fake.state.readStatus = 500;
    server.use(currentUser(), http.get('*/api/projects/:id', () => HttpResponse.json(project)), ...documentsServer().handlers, ...fake.handlers);
    renderWithRouter(routeTree, { initialPath: path });

    const retry = await screen.findByRole('button', { name: /try again/i });
    fake.state.readStatus = undefined;
    await userEvent.click(retry);
    await waitFor(() => expect(shown()).toHaveLength(3));
  });

  it('waits for a running change when leaving, and asks when a text is not stored', async () => {
    const { fake, router } = await start(sample());
    const release = fake.hold();
    await edit('Texts are late', 'Texts never come');
    await goToSection('Settings');
    expect(router.state.location.pathname).toBe(path);
    release();
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/settings`));
    expect(fake.texts()).toContain('Texts never come');

    await goToSection('Risks');
    await screen.findByRole('button', { name: 'Edit Bank is late' });
    fake.fail('text', { status: 400 });
    await edit('Bank is late', 'Lost{Enter}');
    await screen.findByText('Not saved.');
    await goToSection('Settings');
    await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/settings`));
    await goToSection('Risks');
    await waitFor(() => expect(shown()).toContain('Bank is late'));
  });

  it('says that the project is gone, keeps the typed text and changes nothing more', async () => {
    const { fake, api } = await start(sample());
    api.projectStatus = 404;
    fake.state.readStatus = 404;
    fake.fail('text', { status: 404 });
    await edit('Texts are late', 'Texts never come{Enter}');

    expect(await screen.findByText(/This project no longer exists/)).toBeInTheDocument();
    expect(screen.getByText('Texts never come')).toBeInTheDocument();
    await click('Duplicate Bank is late');
    await click('Add risk');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(fake.actions()).toEqual(['text']);
  });

  it('waits for the same person after the end of the session', async () => {
    const { fake } = await start(sample());
    server.use(anonymousUser());
    fake.fail('text', { status: 401 });
    await edit('Texts are late', 'Texts never come{Enter}');

    const banner = await screen.findByRole('region', { name: 'Session ended' });
    expect(shown()).toContain('Texts never come');
    server.use(currentUser());
    await userEvent.click(within(banner).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(fake.texts()).toContain('Texts never come'));
  });
});

const rowOf = (name: string) => handleOf(name).closest<HTMLElement>('[data-text-row]') as HTMLElement;
/** What a row shows in one of its columns, without the words for screen readers only */
const partOfRow = (name: string, part: string) => rowOf(name).querySelector(`[data-part="${part}"]`)?.textContent.replace(/\u00a0/g, ' ').replace(/^(Level|Expected extra effort|Response): /, '');
const cell = (name: RegExp) => screen.getByRole('button', { name });
const possibleMajor = { likelihood: 'possible', impact: 'major' } as const;
const thousand = () => [estimated('Gateway', 1000)];

describe('User Story 2: rating a risk in the matrix', () => {
  it('rates with one click, replaces the rating and removes it', async () => {
    const { fake } = await start(sample(), { workItems: thousand() });
    expect(partOfRow('Bank is late', 'level')).toBe('Not rated');
    await click('Details of Bank is late');
    // Below its row, not in a dialog
    expect(within(rowOf('Bank is late').closest('li') as HTMLElement).getByRole('table', { name: 'Rating of Bank is late' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: 'Possible, Major, about 100 MH: High' }));
    expect(partOfRow('Bank is late', 'level')).toBe('High');
    expect(partOfRow('Bank is late', 'effort')).toBe('40.0 MH');
    expect(cell(/^Possible, Major/)).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(fake.byText('Bank is late').rating).toEqual(possibleMajor));

    await userEvent.click(cell(/^Rare, Severe/));
    expect(partOfRow('Bank is late', 'level')).toBe('Medium');
    expect(partOfRow('Bank is late', 'effort')).toBe('12.5 MH');
    expect(cell(/^Possible, Major/)).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(screen.getByRole('button', { name: 'Remove the rating' }));
    expect(partOfRow('Bank is late', 'level')).toBe('Not rated');
    expect(partOfRow('Bank is late', 'effort')).toBe('–not known');
    await waitFor(() => expect(fake.byText('Bank is late').rating).toBeNull());
  });

  it('is rated by keyboard, and moving through the matrix stores nothing', async () => {
    const { fake } = await start(sample());
    await click('Details of Bank is late');
    expect(cell(/^Likely, Minor/)).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowRight}{ArrowRight}');
    expect(cell(/^Possible, Major/)).toHaveFocus();
    expect(fake.actions()).toEqual([]);

    await userEvent.keyboard(' ');
    expect(cell(/^Possible, Major/)).toHaveFocus();
    await waitFor(() => expect(fake.byText('Bank is late').rating).toEqual(possibleMajor));
    expect(fake.actions()).toEqual(['rate']);
  });

  it('shows the level but no effort while nothing is estimated, and says why', async () => {
    await start([risk('Bank is late', { rating: possibleMajor })], { workItems: [workItem('Gateway', integrations.id)] });
    expect(partOfRow('Bank is late', 'level')).toBe('High');
    expect(partOfRow('Bank is late', 'effort')).toBe('–not known');
    await click('Details of Bank is late');
    expect(await screen.findByText(/Estimate some work items to see it in MH/)).toBeInTheDocument();
    expect(cell(/^Possible, Major/)).toHaveAccessibleName('Possible, Major: High');
  });

  it('knows an estimate of 0', async () => {
    await start([risk('Bank is late', { rating: possibleMajor })], { workItems: [estimated('Gateway', 0)] });
    await waitFor(() => expect(partOfRow('Bank is late', 'effort')).toBe('0.0 MH'));
  });

  it('follows a new estimate', async () => {
    await start([risk('Bank is late', { rating: possibleMajor })], { workItems: thousand() });
    await waitFor(() => expect(partOfRow('Bank is late', 'effort')).toBe('40.0 MH'));
    await goToSection('Work items');
    await userEvent.click(await screen.findByRole('button', { name: /^Estimate Gateway: / }));
    await userEvent.clear(screen.getByRole('textbox', { name: 'Optimistic of Gateway' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Optimistic of Gateway' }), '400{Enter}');
    await goToSection('Risks');
    // (400 + 4 × 1000 + 1000) ÷ 6 = 900
    await screen.findByRole('list', { name: 'Risks' });
    expect(partOfRow('Bank is late', 'effort')).toBe('36.0 MH');
  });

  it('takes a refused rating back and says so', async () => {
    const { fake } = await start([risk('Bank is late', { rating: possibleMajor })]);
    fake.fail('rate', { status: 409, code: 'ProjectBusy' });
    await click('Details of Bank is late');
    await userEvent.click(cell(/^Rare, Minor/));

    expect(await screen.findByText('The rating of "Bank is late" was not changed')).toBeInTheDocument();
    expect(partOfRow('Bank is late', 'level')).toBe('High');
    expect(cell(/^Possible, Major/)).toHaveAttribute('aria-pressed', 'true');
  });

  it('works when the work items cannot be loaded', async () => {
    const { fake } = await start(sample(), { prepare: ({ items }) => (items.state.readStatus = 500) });
    await click('Details of Bank is late');
    await userEvent.click(cell(/^Possible, Major/));
    await waitFor(() => expect(fake.byText('Bank is late').rating).toEqual(possibleMajor));
    expect(partOfRow('Bank is late', 'level')).toBe('High');
  });

  it('leads to the explanation in Settings', async () => {
    const { router } = await start(sample());
    await click('Details of Bank is late');
    await userEvent.click(screen.getByRole('link', { name: 'How risks are rated' }));
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Risks' })).toHaveFocus());
    expect(router.state.location.pathname).toBe(`/projects/${projectId}/settings/risks`);
  });
});

const impact = () => screen.getByRole('textbox', { name: /^Impact in MH/ });

describe('User Story 3: a known impact', () => {
  it('replaces the share of the matrix, and gives it back when it is cleared', async () => {
    const { fake } = await start([risk('Bank is late', { rating: possibleMajor })], { workItems: thousand() });
    await waitFor(() => expect(partOfRow('Bank is late', 'effort')).toBe('40.0 MH'));
    await click('Details of Bank is late');
    await userEvent.type(impact(), '120{Enter}');
    expect(partOfRow('Bank is late', 'effort')).toBe('48.0 MH');
    expect(partOfRow('Bank is late', 'level')).toBe('High');
    expect(impact()).toHaveFocus();
    expect(impact()).toHaveAccessibleDescription('Used instead of about 100\u00a0MH from the matrix.');
    await waitFor(() => expect(fake.byText('Bank is late').impactMh).toBe(120));

    await userEvent.clear(impact());
    await userEvent.type(impact(), '0{Enter}');
    expect(partOfRow('Bank is late', 'effort')).toBe('0.0 MH');

    await userEvent.clear(impact());
    await userEvent.tab();
    expect(partOfRow('Bank is late', 'effort')).toBe('40.0 MH');
    await waitFor(() => expect(fake.byText('Bank is late').impactMh).toBeNull());
    expect(fake.actions()).toEqual(['impact', 'impact', 'impact']);
  });

  it.each(['12,5', '12.5'])('reads %s with either decimal separator', async (typed) => {
    const { fake } = await start(sample());
    await click('Details of Bank is late');
    await userEvent.type(impact(), `${typed}{Enter}`);
    await waitFor(() => expect(fake.byText('Bank is late').impactMh).toBe(12.5));
  });

  it('is stored without a rating, and asks for one', async () => {
    const { fake } = await start(sample(), { workItems: thousand() });
    await click('Details of Bank is late');
    await userEvent.type(impact(), '120{Enter}');
    await waitFor(() => expect(fake.byText('Bank is late').impactMh).toBe(120));
    expect(impact()).toHaveAccessibleDescription('Pick a cell to say how likely it is. Until then this number does not count.');
    expect(partOfRow('Bank is late', 'effort')).toBe('–not known');
  });

  it('keeps a number that is not allowed with the reason, and brings the stored one back with Escape', async () => {
    const { fake } = await start([risk('Bank is late', { impactMh: 8 })]);
    await click('Details of Bank is late');
    await userEvent.clear(impact());
    await userEvent.type(impact(), '1,000');
    await userEvent.click(await box('Bank is late'));
    expect(await screen.findByText('Type the number without separators: 1000.')).toBeInTheDocument();
    expect(impact()).toHaveValue('1,000');

    await userEvent.click(impact());
    await userEvent.keyboard('{Escape}');
    expect(impact()).toHaveValue('8');
    expect(fake.actions()).toEqual([]);
  });

  it('keeps a number that could not be stored, until "Retry"', async () => {
    const { fake } = await start(sample());
    fake.fail('impact', 'offline', 'offline', 'offline');
    await click('Details of Bank is late');
    await userEvent.type(impact(), '120{Enter}');
    await userEvent.click(await screen.findByRole('button', { name: 'Retry the impact of Bank is late' }));
    await waitFor(() => expect(fake.byText('Bank is late').impactMh).toBe(120));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Retry the impact of Bank is late' })).not.toBeInTheDocument());
  });

  it('conflicts with the number of someone else', async () => {
    const { fake } = await start(sample());
    await click('Details of Bank is late');
    fake.byOther.edit('Bank is late', { impactMh: 7 });
    await userEvent.type(impact(), '120{Enter}');
    await userEvent.click(await screen.findByRole('button', { name: 'Load latest the impact of Bank is late' }));
    await waitFor(() => expect(impact()).toHaveValue('7'));
    expect(fake.byText('Bank is late').impactMh).toBe(7);
  });
});

describe('User Story 4: the risk reserve', () => {
  const reserve = () => screen.getByText(/risk reserve/).parentElement as HTMLElement;

  // The table of FR-015
  const table = () => [
    risk('R1', { rating: possibleMajor }),
    risk('R2', { rating: possibleMajor, impactMh: 120 }),
    risk('R3', { rating: { likelihood: 'rare', impact: 'severe' } }),
    risk('R4', { rating: { likelihood: 'likely', impact: 'minor' } }),
    risk('R5', { rating: { likelihood: 'unlikely', impact: 'moderate' }, impactMh: 0 }),
    risk('R6', { impactMh: 120 }),
  ];

  it('stands beside the expected effort and apart from it, and says what does not count', async () => {
    await start(table(), { workItems: thousand() });
    expect(await screen.findByText('107.5 MH risk reserve')).toBeInTheDocument();
    expect(reserve()).toHaveTextContent('1 of 6 not rated');
    expect(screen.getByText(/^1,000\.0 MH/)).toHaveTextContent('1,000.0 MH expected');
    expect(screen.getByRole('list', { name: 'Risks' }).compareDocumentPosition(reserve())).toBe(Node.DOCUMENT_POSITION_PRECEDING);
    expect(['R1', 'R2', 'R3', 'R4', 'R5', 'R6'].map((name) => partOfRow(name, 'effort'))).toEqual(['40.0 MH', '48.0 MH', '12.5 MH', '7.0 MH', '0.0 MH', '–not known']);
  });

  it('counts only known impacts while nothing is estimated', async () => {
    await start(table(), { workItems: [workItem('Gateway', integrations.id)] });
    expect(await screen.findByText('48.0 MH risk reserve')).toBeInTheDocument();
    expect(reserve()).toHaveTextContent('1 of 6 not rated');
    expect(reserve()).toHaveTextContent('3 without an impact in MH, because nothing is estimated');
    expect(screen.getByText('Nothing estimated')).toBeInTheDocument();
  });

  it('says what is missing instead of showing 0', async () => {
    await start([risk('A'), risk('B', { impactMh: 5 })]);
    expect(await screen.findByText('No risk reserve yet. Rate a risk to see it.')).toBeInTheDocument();
    await click('Details of A');
    await userEvent.click(cell(/^Possible, Major/));
    expect(screen.getByText('No risk reserve yet. Estimate some work items, or enter an impact in MH.')).toBeInTheDocument();
  });

  it('is not there without risks', async () => {
    await start([], { workItems: thousand() });
    expect(screen.queryByText(/risk reserve/i)).not.toBeInTheDocument();
  });

  it('explains itself behind the icon, with a link to Settings', async () => {
    await start(table(), { workItems: thousand() });
    await userEvent.click(await screen.findByRole('button', { name: 'About the risk reserve' }));
    const note = await screen.findByRole('dialog', { name: 'About the risk reserve' });
    expect(note).toHaveTextContent('It is not part of the expected effort of the project.');
    expect(within(note).getByRole('link', { name: 'How risks are rated' })).toHaveAttribute('href', `/projects/${projectId}/settings/risks`);
  });

  it('waits for the work items, and can load them again', async () => {
    const { items } = await start(table(), { workItems: thousand(), prepare: (servers) => (servers.items.state.readStatus = 500) });
    expect(await screen.findByText('The work items could not be loaded, so the risk reserve is not known.')).toBeInTheDocument();
    // What a person entered is known without them
    expect(partOfRow('R2', 'effort')).toBe('48.0 MH');
    items.state.readStatus = undefined;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('107.5 MH risk reserve')).toBeInTheDocument();
  });

  it('does not count a risk that someone else deleted', async () => {
    const { fake } = await start(table(), { workItems: thousand() });
    await screen.findByText('107.5 MH risk reserve');
    fake.byOther.remove('R1');
    await edit('R1', 'Mine{Enter}');
    expect(await screen.findByText('67.5 MH risk reserve')).toBeInTheDocument();
    expect(reserve()).toHaveTextContent('1 of 5 not rated');
  });
});

const response = (name: string) => screen.getByRole('combobox', { name: `Response of ${name}` });
const note = () => screen.getByRole('textbox', { name: /^Note about the response/ });

describe('User Story 5: planning a response', () => {
  it('chooses and removes a response at once, keeps the note and changes no number', async () => {
    const { fake } = await start([risk('Bank is late', { rating: possibleMajor })], { workItems: thousand() });
    await screen.findByText('40.0 MH risk reserve');
    await click('Details of Bank is late');
    await userEvent.click(response('Bank is late'));
    await userEvent.click(await screen.findByRole('option', { name: /^Reduce/ }));
    await waitFor(() => expect(partOfRow('Bank is late', 'response')).toBe('Reduce'));
    await userEvent.type(note(), 'Test the gateway early');
    await userEvent.tab();
    await waitFor(() => expect(fake.byText('Bank is late')).toMatchObject({ response: 'reduce', responseNote: 'Test the gateway early' }));

    await userEvent.click(response('Bank is late'));
    await userEvent.click(await screen.findByRole('option', { name: 'No response' }));
    await waitFor(() => expect(partOfRow('Bank is late', 'response')).toBeUndefined());
    await waitFor(() => expect(fake.byText('Bank is late')).toMatchObject({ response: null, responseNote: 'Test the gateway early' }));
    expect([partOfRow('Bank is late', 'level'), partOfRow('Bank is late', 'effort')]).toEqual(['High', '40.0 MH']);
    expect(screen.getByText('40.0 MH risk reserve')).toBeInTheDocument();
  });

  it('takes a refused response back and says so', async () => {
    const { fake } = await start([risk('Bank is late', { response: 'accept' })]);
    fake.fail('respond', { status: 409, code: 'ProjectBusy' });
    await click('Details of Bank is late');
    await userEvent.click(response('Bank is late'));
    await userEvent.click(await screen.findByRole('option', { name: /^Avoid/ }));
    expect(await screen.findByText('The response of "Bank is late" was not changed')).toBeInTheDocument();
    expect(partOfRow('Bank is late', 'response')).toBe('Accept');
  });

  it('keeps a note over the limit, and one that could not be stored', async () => {
    const { fake } = await start(sample());
    await click('Details of Bank is late');
    await userEvent.click(note());
    fireEvent.change(note(), { target: { value: 'n'.repeat(riskResponseNoteMaxLength + 1) } });
    await userEvent.click(impact());
    expect(await screen.findByText(/^The note about a response cannot be longer than/)).toBeInTheDocument();
    expect(fake.actions()).toEqual([]);

    fake.fail('note', { status: 409, code: 'ProjectBusy' });
    await userEvent.click(note());
    fireEvent.change(note(), { target: { value: 'Shorter' } });
    await userEvent.click(impact());
    await userEvent.click(await screen.findByRole('button', { name: 'Retry the note about the response of Bank is late' }));
    await waitFor(() => expect(fake.byText('Bank is late').responseNote).toBe('Shorter'));
  });
});

describe('User Story 6: links to work items and boundaries', () => {
  const gateway = workItem('Payment gateway', integrations.id);
  const callbacks = workItem('Zpětná volání', integrations.id, gateway.id);
  const repeat = workItem('Repeat a payment', integrations.id, callbacks.id);
  const stays = boundary('assumption', 'The gateway stays the same');
  const hosting = boundary('constraint', 'Hosting in the EU');
  const entries = { workItems: [gateway, callbacks, repeat], boundaries: [stays, hosting] };
  const linkField = (kind: 'Work item' | 'Boundary') => screen.findByRole('combobox', { name: `${kind} of Bank is late` });
  const linkIn = (name: string, link: string) => within(rowOf(name)).findByRole('link', { name: link });

  it('finds a work item by a part of its name, with or without accents, and says where it is', async () => {
    const { fake } = await start(sample(), entries);
    await click('Details of Bank is late');
    await userEvent.type(await linkField('Work item'), 'zpetna');
    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Zpětná volání Integrations › Payment gateway']);
    await userEvent.click(options[0]);

    expect(await linkIn('Bank is late', 'Linked work item: Zpětná volání')).toHaveAttribute('href', `/projects/${projectId}/work-items#item-${callbacks.id}`);
    await waitFor(() => expect(fake.byText('Bank is late').workItemId).toBe(callbacks.id));

    await userEvent.click(screen.getByRole('button', { name: 'Remove link of Bank is late' }));
    await waitFor(() => expect(fake.byText('Bank is late').workItemId).toBeNull());
    expect(screen.queryByRole('link', { name: /^Linked work item/ })).not.toBeInTheDocument();
  });

  it('offers the boundaries by type', async () => {
    const { fake } = await start(sample(), entries);
    await click('Details of Bank is late');
    await userEvent.click(await linkField('Boundary'));
    const list = await screen.findByRole('listbox');
    expect(within(list).getAllByRole('group').map((group) => group.textContent)).toEqual(['ConstraintsHosting in the EU', 'AssumptionsThe gateway stays the same']);
    await userEvent.click(screen.getByRole('option', { name: 'The gateway stays the same' }));
    expect(await linkIn('Bank is late', 'Linked boundary: The gateway stays the same')).toBeInTheDocument();
    await waitFor(() => expect(fake.byText('Bank is late').boundaryId).toBe(stays.id));
  });

  it('opens the other section at the linked entry, also inside something collapsed', async () => {
    window.localStorage.setItem(`drozdimate.collapsed-work-items.${projectId}`, JSON.stringify([gateway.id]));
    await start([risk('Bank is late', { workItemId: repeat.id, boundaryId: stays.id })], entries);
    await userEvent.click(await linkIn('Bank is late', 'Linked work item: Repeat a payment'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Repeat a payment' })).toHaveFocus());

    await goToSection('Risks');
    await userEvent.click(await screen.findByRole('link', { name: 'Linked boundary: The gateway stays the same' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move The gateway stays the same' })).toHaveFocus());
  });

  it('takes a link back when someone else deleted the entry, and offers it no more', async () => {
    const { items } = await start(sample(), entries);
    await click('Details of Bank is late');
    await userEvent.click(await linkField('Work item'));
    items.state.items = [gateway];
    await userEvent.click(await screen.findByRole('option', { name: /^Repeat a payment/ }));

    expect(await screen.findByText('The work item of "Bank is late" was not changed')).toBeInTheDocument();
    expect(screen.getByText('The work item no longer exists.')).toBeInTheDocument();
    await waitFor(() => expect(within(rowOf('Bank is late')).queryByRole('link', { name: /^Linked work item/ })).not.toBeInTheDocument());
    await userEvent.click(await linkField('Work item'));
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
  });

  it('says that there is nothing to link yet', async () => {
    await start(sample());
    await click('Details of Bank is late');
    expect(await screen.findByText(/This project has no work items to link yet/)).toBeInTheDocument();
    expect(screen.getByText(/This project has no boundaries to link yet/)).toBeInTheDocument();
  });

  it('keeps links without names while the lists cannot be loaded, and loads them on request', async () => {
    const { items, boundaries } = await start([risk('Bank is late', { workItemId: gateway.id, boundaryId: stays.id })], {
      ...entries,
      prepare: (servers) => {
        servers.items.state.readStatus = 500;
        servers.boundaries.state.readStatus = 500;
      },
    });
    expect(await linkIn('Bank is late', 'Linked work item')).toBeInTheDocument();
    await click('Details of Bank is late');
    const failed = await screen.findByText('The boundaries could not be loaded, so this link cannot be changed now.');
    items.state.readStatus = boundaries.state.readStatus = undefined;
    await userEvent.click(within(failed.parentElement as HTMLElement).getByRole('button', { name: 'Try again' }));
    expect(await linkIn('Bank is late', 'Linked boundary: The gateway stays the same')).toBeInTheDocument();
  });

  it('loads the lists again, once, for an entry it does not know', async () => {
    const { fake, items } = await start([risk('Bank is late', { workItemId: gateway.id })], {
      ...entries,
      // Two lists from different moments: the second one no longer has the item
      prepare: (servers) => (servers.items.state.items = [callbacks]),
    });
    expect(await linkIn('Bank is late', 'Linked work item')).toBeInTheDocument();
    await waitFor(() => expect([items.state.reads, fake.state.reads]).toEqual([2, 2]));
    await pause();
    expect([items.state.reads, fake.state.reads]).toEqual([2, 2]);
  });

  it('shows the current name of a renamed entry', async () => {
    await start([risk('Bank is late', { boundaryId: stays.id })], entries);
    await linkIn('Bank is late', 'Linked boundary: The gateway stays the same');
    await goToSection('Boundaries');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit The gateway stays the same' }));
    await userEvent.keyboard('{Control>}a{/Control}Another gateway{Enter}');
    await goToSection('Risks');
    expect(await screen.findByRole('link', { name: /^Linked boundary: .*Another gateway/ })).toBeInTheDocument();
  });

  it('loses the link with the entry, and gets it back with the undo', async () => {
    await start([risk('Bank is late', { workItemId: repeat.id })], entries);
    await linkIn('Bank is late', 'Linked work item: Repeat a payment');
    await goToSection('Work items');
    // The whole branch
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Payment gateway', hidden: true }));
    await goToSection('Risks');
    await waitFor(() => expect(within(rowOf('Bank is late')).queryByRole('link')).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await linkIn('Bank is late', 'Linked work item: Repeat a payment')).toBeInTheDocument();
  });

  it('says what an undo of the risk could not bring back', async () => {
    const { items } = await start([risk('Bank is late', { workItemId: repeat.id, boundaryId: stays.id })], entries);
    await linkIn('Bank is late', 'Linked work item: Repeat a payment');
    await click('Delete Bank is late');
    await screen.findByRole('region', { name: 'No risks yet' });
    items.state.items = [gateway];
    await undo('"Bank is late"');
    expect(await screen.findByText('Its work item no longer exists.')).toBeInTheDocument();
    expect(within(rowOf('Bank is late')).queryByRole('link', { name: /work item/ })).not.toBeInTheDocument();
    expect(await linkIn('Bank is late', 'Linked boundary: The gateway stays the same')).toBeInTheDocument();
  });
});
