import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import { boundariesServer } from '@/test/boundariesServer';
import { currentUser, problem, projectList, server } from '@/test/msw';
import { goToSection } from '@/test/projectMenu';
import { renderWithRouter } from '@/test/renderWithRouter';
import { risk, risksServer } from '@/test/risksServer';
import { shown } from '@/test/specificationTexts';
import { summaryText } from '@/test/summaryTexts';
import { testProject, testProjectAnswers } from '@/test/testProject';
import { workItem, workItemsServer } from '@/test/workItemsServer';
import type { Boundary, Risk, WorkItem } from './api';
import { shortText } from './textList/shortText';

// A request without an answer is repeated at once instead of after seconds
vi.mock('@/lib/api/idempotency', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/idempotency')>()),
  repeatDelays: [0, 0],
}));

const projectId = testProject.project.id;
const base = `/projects/${projectId}`;
const path = `${base}/summary`;

type Read = 'areas' | 'work-items' | 'risks' | 'boundaries' | 'documents';

interface StartOptions {
  at?: string;
  workItems?: readonly WorkItem[];
  risks?: readonly Risk[];
  boundaries?: readonly Boundary[];
  /** All of the Test Project by default */
  areas?: Partial<typeof testProjectAnswers.areas>;
  warranty?: number;
  failing?: Read[];
  /** Reads that get no answer until `release` */
  held?: Read[];
}

/** The page of the Test Project, with the servers of its sections */
async function start(options: StartOptions = {}) {
  const { at = path, workItems = testProject.workItems, risks = testProject.risks, boundaries = testProject.boundaries, held = [] } = options;
  const risksFake = risksServer(risks);
  const itemsFake = workItemsServer(workItems, risksFake);
  const boundariesFake = boundariesServer(boundaries, undefined, risksFake);
  const failing = new Set<Read>(options.failing);
  const api = { projectStatus: 200, warranty: options.warranty ?? testProjectAnswers.project.warranty };
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });

  server.use(
    // Before the servers of the sections. Without an answer, the next handler gives it
    http.get('*/api/projects/:id/:read', async ({ params }) => {
      if (held.includes(params.read as Read)) {
        await gate;
      }
      return failing.has(params.read as Read) ? problem(500) : undefined;
    }),
    currentUser(),
    projectList(),
    http.get('*/api/projects/:id', () =>
      api.projectStatus === 200 ? HttpResponse.json({ ...testProjectAnswers.project, warranty: api.warranty }) : problem(api.projectStatus),
    ),
    http.get('*/api/projects/:id/areas', () => HttpResponse.json({ ...testProjectAnswers.areas, ...options.areas })),
    http.get('*/api/projects/:id/documents', () => HttpResponse.json(testProjectAnswers.documents)),
    ...itemsFake.handlers,
    ...risksFake.handlers,
    ...boundariesFake.handlers,
  );
  const app = renderWithRouter(routeTree, { initialPath: at });
  await screen.findByRole('heading', { level: 1, name: 'Test project' });
  if (at.startsWith(path)) {
    await screen.findByRole('heading', { level: 2, name: 'Summary' });
  }
  if (held.length === 0) {
    await waitFor(() => expect(screen.queryByText(/^(Loading|Calculating|Checking) .*…$/)).not.toBeInTheDocument());
  }
  return { ...app, items: itemsFake, risks: risksFake, boundaries: boundariesFake, failing, api, release };
}

/** A part of the page by its heading */
function part(title: string) {
  const root = screen.getByRole('heading', { level: 3, name: title }).parentElement?.parentElement?.parentElement;
  if (!root) throw new Error(`No part ${title}`);
  return root;
}

const finalNumbers = () => within(part('Final numbers')).queryAllByRole('definition').map((element) => element.textContent);
const rows = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .map((row) => Array.from(row.children, (cell) => cell.textContent).join(' | '));
const riskRange = () => rows(within(part('Final numbers')).getByRole('table')).slice(1);
const areaCells = (name: string) =>
  Array.from(within(part('Estimation')).getByRole('rowheader', { name: new RegExp(`^${name}`) }).parentElement?.children ?? [], (cell) =>
    cell.textContent?.replace(/\s+/g, ' ').trim(),
  );
const todos = () => within(part('To do before you send it')).queryAllByRole('listitem').map((entry) => entry.textContent);
const todoLink = (name: RegExp) => within(part('To do before you send it')).getByRole('link', { name });
const chooseUnit = (name: RegExp) => userEvent.click(screen.getByRole('radio', { name }));
const heading = (name: string, level = 3) => screen.getByRole('heading', { level, name });
const nothingLeft = 'Nothing is left to do.';

const analysis = testProject.areas.items[0];
const estimated = (name: string, optimistic: number, mostLikely: number, pessimistic: number): WorkItem => ({
  ...workItem(name, analysis.id),
  estimate: { optimistic, mostLikely, pessimistic },
});
/** Narrow, so nothing in it stands out */
const narrow = () => [estimated('A', 100, 100, 100), estimated('B', 60, 60, 60)];

beforeEach(() => {
  window.localStorage.clear();
  // jsdom has no layout, and the router scrolls to the part that the address names
  Element.prototype.scrollIntoView = vi.fn();
});

describe('User Story 1: the final numbers', () => {
  it('shows them and the possible risk range', async () => {
    await start();

    expect(finalNumbers()).toEqual(['2529.0 MH', '2179 to 2879 MH at 80 %', '3034.9 MH', '2614 to 3455 MH at 80 %']);
    expect(riskRange()).toEqual(['No risk happens | 0.0 | 2529.0 | 3034.9', 'On average | 404.6 | 2933.6 | 3439.4', 'Every risk happens | 1460.4 | 3989.4 | 4495.2']);
    expect(screen.getByText('14 of 100 work items are not estimated, so the numbers are too low.')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 }).map(({ textContent }) => textContent)).toEqual([
      'Final numbers',
      'To do before you send it',
      'Estimation',
      'What could blow up',
      'Risks',
      'Boundaries',
    ]);
  });

  it('switches everything to man-days and remembers it', async () => {
    const { unmount } = await start();
    expect(screen.getByText('1 MD = 8 MH')).toBeInTheDocument();
    await chooseUnit(/^MD/);

    expect(finalNumbers()).toEqual(['316.1 MD', '272 to 360 MD at 80 %', '379.4 MD', '327 to 432 MD at 80 %']);
    expect(riskRange()[1]).toBe('On average | 50.6 | 366.7 | 429.9');
    expect(within(part('Risks')).getByText('50.6 MD risk reserve, 16.0 % of the estimate')).toBeInTheDocument();
    // Only the sentence about the conversion still says man-hours, and the switch itself
    const mentions = screen.getAllByText(/\bMH\b/).map(({ textContent }) => textContent);
    expect(mentions).toEqual(['1 MD = 8 MH', 'MH (man-hours)']);

    unmount();
    await start();
    expect(screen.getByRole('radio', { name: /^MD/ })).toBeChecked();
    expect(finalNumbers()[0]).toBe('316.1 MD');
  });

  it('switches also when the choice cannot be remembered', async () => {
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    await start();
    await chooseUnit(/^MD/);
    expect(finalNumbers()[0]).toBe('316.1 MD');
    blocked.mockRestore();
  });

  it.each<[string, StartOptions, string, string]>([
    ['no areas', { areas: { items: [], shareTotal: 0, sharesComplete: false }, workItems: [] }, 'Nothing to add up yet. Set up the areas of the project first.', 'areas'],
    ['no work items', { workItems: [] }, 'Nothing to add up yet. Add work items and estimate them.', 'work-items'],
    ['no estimates', { workItems: [workItem('A', analysis.id)] }, 'Nothing is estimated yet. Estimate the work items to see the final numbers.', 'work-items'],
  ])('leads to the next step with %s', async (_case, options, text, section) => {
    await start(options);

    const root = within(part('Final numbers'));
    expect(root.getByText(text)).toBeInTheDocument();
    expect(root.getByRole('link', { name: /^Go to/ })).toHaveAttribute('href', `${base}/${section}`);
    // An own impact alone gives no range
    expect(root.queryByRole('table')).not.toBeInTheDocument();
    // The other parts stay
    expect(within(part('Risks')).getByRole('table')).toBeInTheDocument();
    expect(within(part('Boundaries')).getByText('A native mobile app.')).toBeInTheDocument();
  });

  it('shows 0 for a project estimated with 0 MH, without shares, status and percentage', async () => {
    await start({ workItems: [estimated('A', 0, 0, 0)] });

    expect(finalNumbers()).toEqual(['0.0 MH', '0.0 to 0.0 MH at 80 %', '0.0 MH', '0.0 to 0.0 MH at 80 %']);
    expect(areaCells('Analysis')[6]).toBe('Share target 10 %');
    expect(within(part('What could blow up')).getAllByText('Nothing stands out.')).toHaveLength(2);
    expect(within(part('Risks')).queryByText(/of the estimate/)).not.toBeInTheDocument();
  });

  it('counts a change that is still on its way', async () => {
    const { items } = await start({ at: `${base}/work-items`, workItems: narrow() });
    const release = items.hold();
    // Leaving waits for changed texts and numbers. A delete goes on without its section
    await userEvent.click(await screen.findByRole('button', { name: 'Delete B', hidden: true }));
    await goToSection('Summary');

    await waitFor(() => expect(finalNumbers()[0]).toBe('100.0 MH'));
    expect(items.byName('B')).toBeDefined();
    release();
    await waitFor(() => expect(items.byName('B')).toBeUndefined());
    expect(finalNumbers()[0]).toBe('100.0 MH');
  });

  it('says that the project is gone when a change found it out', async () => {
    const { api, risks } = await start({ at: `${base}/risks`, risks: [risk('Bank is late')] });
    risks.fail('duplicate', { status: 404 });
    risks.state.readStatus = 404;
    api.projectStatus = 404;
    await userEvent.click(await screen.findByRole('button', { name: 'Duplicate Bank is late', hidden: true }));
    await screen.findByText(/This project no longer exists/);
    await goToSection('Summary');

    expect(await screen.findByRole('heading', { level: 2, name: 'Summary' })).toBeInTheDocument();
    expect(screen.getByText(/This project no longer exists/)).toBeInTheDocument();
  });

  it('is not there for someone who is not a member', async () => {
    server.use(
      currentUser(),
      projectList(),
      http.get('*/api/projects/:id', () => problem(404)),
      http.get('*/api/projects/:id/:read', () => problem(404)),
    );
    renderWithRouter(routeTree, { initialPath: path });

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.queryByText('Final numbers')).not.toBeInTheDocument();
  });

  it('gives the focus to its heading when a link asks for it', async () => {
    const { router } = await start({ at: `${base}/risks` });
    await router.navigate({ to: '/projects/$projectId/summary', params: { projectId }, state: { focusHeading: true } });

    await waitFor(() => expect(heading('Summary', 2)).toHaveFocus());
  });
});

describe('a part that cannot be loaded', () => {
  const checksMessage = 'Some checks could not be made, because a part of the project could not be loaded.';
  const workItemMessages = [
    'The work items could not be loaded, so the final numbers are not known.',
    'The risk range could not be calculated.',
    checksMessage,
    'The areas and their work items could not be loaded.',
    'The work items could not be checked.',
    'The risks could not be checked.',
    'The work items could not be loaded, so the risk reserve is not known.',
  ];

  it.each<[Read, string[]]>([
    ['work-items', workItemMessages],
    ['risks', ['The risk range could not be calculated.', checksMessage, 'The risks could not be checked.', 'The risks could not be loaded.']],
    ['areas', [checksMessage, 'The areas and their work items could not be loaded.', 'The work items could not be checked.']],
    ['boundaries', [checksMessage, 'The boundaries could not be loaded.']],
  ])('says so without the %s, leaves the others alone and tries again', async (read, messages) => {
    const { failing } = await start({ failing: [read] });
    const alerts = () => screen.queryAllByRole('alert').map(({ textContent }) => textContent?.replace('Try again', '').trim());

    await waitFor(() => expect(alerts()).toEqual(messages));
    if (read !== 'work-items') {
      expect(finalNumbers()[0]).toBe('2529.0 MH');
    }
    if (read !== 'boundaries') {
      expect(within(part('Boundaries')).getByText('A native mobile app.')).toBeInTheDocument();
    }
    expect(screen.queryByText(nothingLeft)).not.toBeInTheDocument();

    failing.clear();
    await userEvent.click(screen.getAllByRole('button', { name: 'Try again' })[0]);
    await waitFor(() => expect(alerts()).toEqual([]));
    expect(finalNumbers()[0]).toBe('2529.0 MH');
    expect(todos()).toHaveLength(6);
  });

  it('says that it loads, while the others are ready', async () => {
    const { release } = await start({ held: ['work-items'], risks: [], boundaries: [] });

    expect(await within(part('Risks')).findByText('No risks yet. Ask yourself what could go wrong.')).toBeInTheDocument();
    expect(within(part('Final numbers')).getByText('Calculating the final numbers…')).toBeInTheDocument();
    expect(within(part('To do before you send it')).getByText('Checking the project…')).toBeInTheDocument();
    expect(screen.queryByText(nothingLeft)).not.toBeInTheDocument();

    release();
    await waitFor(() => expect(finalNumbers()[0]).toBe('2529.0 MH'));
  });

  it('marks no source as outdated without the documents, and says that a check is missing', async () => {
    const { failing } = await start({ failing: ['documents'], at: `${base}/areas` });
    failing.delete('areas');
    await goToSection('Summary');

    expect(await screen.findByText('A native mobile app.')).toBeInTheDocument();
    expect(screen.queryByText('Outdated source')).not.toBeInTheDocument();
    expect(await screen.findByText(/^Some checks could not be made/)).toBeInTheDocument();

    failing.clear();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Outdated source')).toBeInTheDocument();
    expect(screen.queryByText(/^Some checks could not be made/)).not.toBeInTheDocument();
  });
});

describe('User Story 2: where the effort goes', () => {
  it('has a row for each area and the way to the final numbers', async () => {
    await start();

    const headers = within(part('Estimation')).getAllByRole('rowheader').map(({ textContent }) => textContent);
    expect(headers).toHaveLength(testProject.areas.items.length + 3);
    expect(headers.slice(-3)).toEqual(['Total without warranty', 'Warranty 20 %', 'Total with warranty']);
    expect(areaCells('Testing')).toEqual([
      'Testing',
      'Min 256',
      'Most likely 464',
      'Max 984',
      'Average 568.0',
      'Expected 516.0',
      'Share 20.4 % target 8 %Far off, 12.4 points over',
    ]);

    await chooseUnit(/^MD/);
    expect(areaCells('Testing').slice(1, 6)).toEqual(['Min 32', 'Most likely 58', 'Max 123', 'Average 71.0', 'Expected 64.5']);
  });

  it('judges no area while the targets do not total 100 %', async () => {
    await start({ areas: { shareTotal: 90, sharesComplete: false } });

    const root = within(part('Estimation'));
    expect(root.getByText(/because the targets total 90 %/)).toBeInTheDocument();
    expect(root.queryByText('On target')).not.toBeInTheDocument();
    expect(todos()).toContain('The targets of the areas total 90 %. Change them to total 100 %.');
  });

  it('leads to an area in Work items, which opens and gets the focus', async () => {
    const testing = testProject.areas.items[7];
    window.localStorage.setItem(`drozdimate.collapsed-work-items.${projectId}`, JSON.stringify([testing.id]));
    await start({ workItems: narrow() });
    await userEvent.click(within(part('Estimation')).getByRole('link', { name: 'Testing' }));

    const areaHeading = await screen.findByRole('button', { name: 'Testing' });
    await waitFor(() => expect(areaHeading).toHaveFocus());
    expect(areaHeading).toHaveAttribute('aria-expanded', 'true');
  });

  it.each([
    ['estimation', 'Estimation'],
    ['blow-up', 'What could blow up'],
  ])('gives the focus to the part the address names: #%s', async (hash, name) => {
    await start({ at: `${path}#${hash}` });
    await waitFor(() => expect(heading(name)).toHaveFocus());
  });
});

describe('User Story 3: what is left to do', () => {
  it('lists what applies to the project', async () => {
    await start();

    expect(todos()).toEqual([
      '14 of 100 work items have no estimate. Estimate them, or the price is too low.',
      '2 of 11 risks are not rated. Rate them, or the risk range is too low.',
      '1 area is far off its target. Check its estimates or the target.',
      '9 work items could blow up. Split them, or ask the client about them.',
      '5 assumptions are not confirmed. Ask the client, then move the confirmed ones to Constraints.',
      '1 boundary comes from an outdated document. Check whether it still holds.',
    ]);
  });

  it.each([
    [/^14 of 100/, 'Work items'],
    [/^2 of 11/, 'Risks'],
    [/^5 assumptions/, 'Boundaries'],
    [/^1 boundary/, 'Boundaries'],
  ])('leads to the section where %s can be done', async (name, section) => {
    await start();
    await userEvent.click(todoLink(name));

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: section })).toHaveFocus());
  });

  it('leads to a part of this page, also when the same to-do is pressed again', async () => {
    await start();
    for (const [name, title] of [
      [/^1 area/, 'Estimation'],
      [/^9 work items/, 'What could blow up'],
      [/^9 work items/, 'What could blow up'],
    ] as const) {
      await userEvent.click(todoLink(name));
      await waitFor(() => expect(heading(title)).toHaveFocus());
    }
  });

  it('says that nothing is left', async () => {
    await start({
      areas: { items: [{ ...testProjectAnswers.areas.items[0], targetWorkloadShare: 100 }] },
      workItems: narrow(),
      risks: [risk('Small', { rating: { likelihood: 'rare', impact: 'minor' } })],
      boundaries: testProject.boundaries.filter(({ type, sourceDocumentId }) => type === 'exclusion' && sourceDocumentId === null),
    });

    expect(screen.getByText(nothingLeft)).toBeInTheDocument();
    expect(todos()).toEqual([]);
  });
});

describe('User Story 4: what could blow up', () => {
  const list = (title: string) => {
    const root = within(part('What could blow up')).getByRole('heading', { level: 4, name: title }).parentElement?.parentElement;
    if (!root) throw new Error(`No list ${title}`);
    return within(root);
  };

  it('lists the widest estimates and the most expensive risks', async () => {
    await start();
    const names = (title: string) => list(title).getAllByRole('link').map(({ textContent }) => textContent);

    expect(names('Work items')).toEqual(['Bug fixing', 'Acceptance testing with the utility', 'Suspected leak', 'Receive invoices', 'Automated end-to-end tests']);
    await userEvent.click(list('Work items').getByRole('button', { name: 'Show all 9' }));
    expect(names('Work items').slice(5)).toEqual(['Moving house', 'Functional requirements', 'Design system', 'Send a reading']);
    expect(names('Risks')).toEqual([3, 5, 1, 4].map((index) => testProject.risks[index].text));
  });

  it('leads to a work item inside something collapsed', async () => {
    const group = workItem('Readings', analysis.id);
    const leak = { ...estimated('Suspected leak', 10, 20, 90), parentWorkItemId: group.id };
    window.localStorage.setItem(`drozdimate.collapsed-work-items.${projectId}`, JSON.stringify([analysis.id, group.id]));
    await start({ workItems: [group, leak] });
    await userEvent.click(list('Work items').getByRole('link', { name: 'Suspected leak' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Suspected leak' })).toHaveFocus());
  });

  it('leads to a risk', async () => {
    await start();
    await userEvent.click(list('Risks').getAllByRole('link')[0]);

    await waitFor(() => expect(screen.getByRole('button', { name: `Move ${shortText(testProject.risks[3].text)}` })).toHaveFocus());
  });

  it('says that nothing stands out', async () => {
    await start({ workItems: narrow(), risks: [risk('Small', { rating: { likelihood: 'likely', impact: 'minor' } })] });

    expect(list('Work items').getByText('Nothing stands out.')).toBeInTheDocument();
    expect(list('Risks').getByText('Nothing stands out.')).toBeInTheDocument();
  });
});

describe('User Story 5: the risks at a glance', () => {
  it('counts the levels, shows the reserve with its percentage and opens a cell', async () => {
    await start();
    const root = within(part('Risks'));
    for (const text of ['404.6 MH risk reserve, 16.0 % of the estimate', '3 High', '2 Medium', '4 Low', '2 not rated']) {
      expect(root.getByText(text)).toBeInTheDocument();
    }
    const expected = testProject.risks[3].text;
    await userEvent.click(root.getByRole('button', { name: 'Likely, Major, High: 1 risk' }));
    const cell = await screen.findByRole('dialog', { name: 'Likely, Major, High: 1 risk' });
    expect(cell).toHaveTextContent('177.0 MH expected extra effort · Reduce');

    await userEvent.click(within(cell).getByRole('link', { name: expected }));
    await waitFor(() => expect(screen.getByRole('button', { name: `Move ${shortText(expected)}` })).toHaveFocus());
  });

  it('leads to Risks and to the explanation of the scales', async () => {
    await start();
    const root = within(part('Risks'));

    expect(root.getByRole('link', { name: 'Risks' })).toHaveAttribute('href', `${base}/risks`);
    expect(root.getByRole('link', { name: 'How risks are rated' })).toHaveAttribute('href', `${base}/settings/risks`);
  });

  it('shows no matrix without risks', async () => {
    await start({ risks: [] });

    expect(within(part('Risks')).getByText('No risks yet. Ask yourself what could go wrong.')).toBeInTheDocument();
    expect(within(part('Risks')).queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows the matrix without numbers while the work items are missing', async () => {
    await start({ failing: ['work-items'] });
    const root = within(part('Risks'));
    await userEvent.click(root.getByRole('button', { name: 'Likely, Major, High: 1 risk' }));

    expect(await screen.findByRole('dialog', { name: 'Likely, Major, High: 1 risk' })).not.toHaveTextContent('MH');
    expect(root.getByRole('columnheader', { name: /^Major/ })).not.toHaveTextContent('about');
    expect(root.queryByText(/of the estimate/)).not.toBeInTheDocument();
  });
});

describe('User Story 7: where it comes from', () => {
  // The icon of each text in summary-texts.md, with the numbers of the Test Project
  const icons: [button: string, text: string][] = [
    ['About the number without warranty', 'Final numbers/Without warranty'],
    ['About the number with warranty of 20 %', 'Final numbers/With warranty'],
    ['About the possible risk range', 'Final numbers/Possible risk range'],
    ['About the to-dos', 'To do before you send it'],
    ['About Min', 'Estimation/Min'],
    ['About Most likely', 'Estimation/Most likely'],
    ['About Max', 'Estimation/Max'],
    ['About Average', 'Estimation/Average'],
    ['About Expected', 'Estimation/Expected'],
    ['About Share', 'Estimation/Share'],
    ['About the warranty', 'Estimation/Warranty'],
    ['About the work items that could blow up', 'What could blow up/Work items'],
    ['About the risks that could blow up', 'What could blow up/Risks'],
    ['About the risk matrix', 'Risks/Matrix'],
  ];

  async function open(button: string) {
    await userEvent.click(screen.getByRole('button', { name: button, hidden: true }));
    return screen.findByRole('dialog', { name: button });
  }

  it('explains every calculated number and every selection with the approved text', async () => {
    await start();
    for (const [button, text] of icons) {
      expect(shown(await open(button)), button).toEqual(summaryText(text));
      await userEvent.keyboard('{Escape}');
    }
    expect(shown(await open('About the risk reserve'))).toContain(summaryText('Risks/Risk reserve')[0]);
  });

  it('changes an open note with the unit', async () => {
    await start();
    await chooseUnit(/^MD/);

    expect(await open('About the work items that could blow up')).toHaveTextContent('expected effort: 9.5 MD here.');
  });

  it('changes its notes with a setting, an estimate and a risk', async () => {
    const { api, items, risks, queryClient } = await start();
    api.warranty = 30;
    items.state.items = [...items.state.items, { ...estimated('More', 471, 471, 471) }];
    risks.byOther.edit(testProject.risks[0].text, { rating: { likelihood: 'likely', impact: 'minor' } });
    await queryClient.invalidateQueries();

    await waitFor(() => expect(finalNumbers()[2]).toBe('3900.1 MH'));
    expect(await open('About the number with warranty of 30 %')).toHaveTextContent('3000.0 × (1 + 30 %) = 3900.1 MH');
    await userEvent.keyboard('{Escape}');
    expect(await open('About the possible risk range')).toHaveTextContent('1 of 11 risks is not rated and does not count.');
  });

  it('names every setting with its value and leads to its page', async () => {
    await start();
    const note = within(await open('About the number without warranty'));
    expect(note.getByText('Settings in use: confidence 80 %, correlation 0.2, spread divisor 6')).toBeInTheDocument();
    await userEvent.click(note.getByRole('link', { name: 'Estimation settings' }));

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Estimation' })).toHaveFocus());
  });
});

describe('User Story 6: what the price does not include', () => {
  it('lists the exclusions in full, and folds the other boundaries', async () => {
    await start();
    const root = within(part('Boundaries'));
    const texts = (type: Boundary['type']) => testProject.boundaries.filter((entry) => entry.type === type).map(({ text }) => text);
    const links = () => root.getAllByRole('link').map(({ textContent }) => textContent).slice(1);

    expect(links()).toEqual(texts('exclusion'));
    expect(root.getAllByText('Outdated source')).toHaveLength(1);
    await userEvent.click(root.getByRole('button', { name: 'Assumptions (5)' }));
    await userEvent.click(root.getByRole('button', { name: 'Constraints (5)' }));
    expect(links()).toEqual([...texts('exclusion'), ...texts('assumption'), ...texts('constraint')]);
  });

  it('leads to a boundary', async () => {
    await start();
    await userEvent.click(within(part('Boundaries')).getByRole('link', { name: 'A native mobile app.' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Move A native mobile app.' })).toHaveFocus());
  });

  it('recommends to write down exclusions', async () => {
    await start({ boundaries: [] });

    expect(screen.getByText('No exclusions yet. Write down what the price does not include.')).toBeInTheDocument();
    expect(within(part('Boundaries')).getByRole('link', { name: 'Boundaries' })).toHaveAttribute('href', `${base}/boundaries`);
  });
});
