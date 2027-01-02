import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import { boundariesServer } from '@/test/boundariesServer';
import { currentUser, problem, projectList, server } from '@/test/msw';
import { plainSpaces } from '@/test/plainSpaces';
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
  const root = screen.getByRole('heading', { level: 3, name: title }).closest('section');
  if (!root) throw new Error(`No part ${title}`);
  return root;
}

const finalNumbers = () => within(part('Final numbers')).queryAllByRole('definition').map((element) => plainSpaces(element.textContent));
const rows = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .map((row) => Array.from(row.children, (cell) => plainSpaces(cell.textContent)).join(' | '));
const riskRange = () => rows(within(part('Final numbers')).getByRole('table', { name: 'If risks happen' }));
/** The numbers beside the matrix */
const riskFigures = () => plainSpaces(within(part('Risks')).getByText(/^Risk reserve/).parentElement?.parentElement?.textContent);
const warning = () => within(part('Final numbers')).queryByText(/not estimated, see/)?.textContent;
const areaCells = (name: string) =>
  Array.from(within(part('Estimation')).getByRole('rowheader', { name: new RegExp(`^${name}`) }).parentElement?.children ?? [], (cell) =>
    cell.textContent?.replace(/\s+/g, ' ').trim(),
  );
/** The to-dos as they are seen, without what their links add for screen readers */
const todos = () =>
  within(part('To do before you send it'))
    .queryAllByRole('listitem')
    .map((entry) => plainSpaces(entry.textContent.replace(/: [^:]*$/, '')));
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
  it('shows them beside what they could be if risks happen', async () => {
    await start();

    expect(finalNumbers()).toEqual(['2,529.0 MH', '2,179 to 2,879 MH at 80 %', '3,034.9 MH', '2,614 to 3,455 MH at 80 %']);
    expect(riskRange()).toEqual([
      'If risks happen | Extra MH | Without warranty | With warranty',
      'No risk | 0.0 | 2,529.0 | 3,034.9',
      'On average | +404.6 | 2,933.6 | 3,439.4',
      'Every risk | +1,460.4 | 3,989.4 | 4,495.2',
    ]);
    expect(warning()).toBe('14 of 100 work items are not estimated, see to-do');
    expect(within(part('Final numbers')).getByText('Risks are not included.')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 }).map(({ textContent }) => textContent)).toEqual([
      'Final numbers',
      'To do before you send it',
      'Estimation',
      'Widest estimates',
      'Risks',
      'Boundaries',
    ]);
  });

  it('switches everything to man-days and remembers it', async () => {
    const { unmount } = await start();
    expect(screen.getByText('1 MD = 8 MH')).toBeInTheDocument();
    await chooseUnit(/^MD/);

    expect(finalNumbers()).toEqual(['316.1 MD', '272 to 360 MD at 80 %', '379.4 MD', '327 to 432 MD at 80 %']);
    expect(riskRange()).toEqual([
      'If risks happen | Extra MD | Without warranty | With warranty',
      'No risk | 0.0 | 316.1 | 379.4',
      'On average | +50.6 | 366.7 | 429.9',
      'Every risk | +182.5 | 498.7 | 561.9',
    ]);
    expect(riskFigures()).toContain('50.6 MD16.0 % of the estimate');
    // Only the sentence about the conversion still says man-hours, and the switch itself
    const mentions = screen.getAllByText(/\bMH\b/).map(({ textContent }) => plainSpaces(textContent));
    expect(mentions).toEqual(['1 MD = 8 MH', 'MH (man-hours)']);

    unmount();
    await start();
    expect(screen.getByRole('radio', { name: /^MD/ })).toBeChecked();
    expect(finalNumbers()[0]).toBe('316.1 MD');
  });

  it('leads from the warning to the to-dos, each time it is pressed', async () => {
    await start();
    for (let press = 0; press < 2; press++) {
      await userEvent.click(within(part('Final numbers')).getByRole('link', { name: 'to-do' }));
      await waitFor(() => expect(heading('To do before you send it')).toHaveFocus());
      heading('To do before you send it').blur();
    }
  });

  it('has no warning when everything is estimated, and says when no risk counts', async () => {
    await start({ workItems: narrow(), risks: [risk('Bank is late')] });

    expect(warning()).toBeUndefined();
    const root = within(part('Final numbers'));
    expect(root.getByText('No risk counts yet. Rate your risks to see the range.')).toBeInTheDocument();
    expect(root.getByRole('link', { name: 'Go to Risks' })).toHaveAttribute('href', `${base}/risks`);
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
    expect(within(part('Risks')).getByRole('table', { name: 'Risks by likelihood and impact' })).toBeInTheDocument();
    expect(within(part('Boundaries')).getByText('A native mobile app.')).toBeInTheDocument();
  });

  it('shows 0 for a project estimated with 0 MH, without shares, status and percentage', async () => {
    await start({ workItems: [estimated('A', 0, 0, 0)] });

    expect(finalNumbers()).toEqual(['0.0 MH', '0.0 to 0.0 MH at 80 %', '0.0 MH', '0.0 to 0.0 MH at 80 %']);
    expect(areaCells('Analysis')).toEqual(['Analysis', 'Expected 0.0', 'Share / target target 10 %', 'Min 0', 'Most likely 0', 'Max 0']);
    expect(screen.getAllByText('Nothing stands out.')).toHaveLength(2);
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
    'The work items could not be loaded, so the risk reserve is not known.',
    'The risks could not be checked.',
  ];

  it.each<[Read, string[]]>([
    ['work-items', workItemMessages],
    ['risks', ['The risk range could not be calculated.', checksMessage, 'The risks could not be loaded.']],
    ['areas', [checksMessage, 'The areas and their work items could not be loaded.', 'The work items could not be checked.']],
    ['boundaries', [checksMessage, 'The boundaries could not be loaded.']],
  ])('says so without the %s, leaves the others alone and tries again', async (read, messages) => {
    const { failing } = await start({ failing: [read] });
    const alerts = () => screen.queryAllByRole('alert').map(({ textContent }) => textContent?.replace('Try again', '').trim());

    await waitFor(() => expect(alerts()).toEqual(messages));
    if (read !== 'work-items') {
      expect(finalNumbers()[0]).toBe('2,529.0 MH');
    }
    if (read !== 'boundaries') {
      expect(within(part('Boundaries')).getByText('A native mobile app.')).toBeInTheDocument();
    }
    expect(screen.queryByText(nothingLeft)).not.toBeInTheDocument();

    failing.clear();
    await userEvent.click(screen.getAllByRole('button', { name: 'Try again' })[0]);
    await waitFor(() => expect(alerts()).toEqual([]));
    // The messages leave when the loading starts, before the answer is there
    await waitFor(() => expect(finalNumbers()[0]).toBe('2,529.0 MH'));
    await waitFor(() => expect(todos()).toHaveLength(6));
  });

  it('says that it loads, while the others are ready', async () => {
    const { release } = await start({ held: ['work-items'], risks: [], boundaries: [] });

    expect(await within(part('Risks')).findByText('No risks yet. Ask yourself what could go wrong.')).toBeInTheDocument();
    expect(within(part('Final numbers')).getByText('Calculating the final numbers…')).toBeInTheDocument();
    expect(within(part('To do before you send it')).getByText('Checking the project…')).toBeInTheDocument();
    expect(screen.queryByText(nothingLeft)).not.toBeInTheDocument();

    release();
    await waitFor(() => expect(finalNumbers()[0]).toBe('2,529.0 MH'));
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

describe('the sections of the page', () => {
  it('have an icon each, except the final numbers and the to-dos', async () => {
    await start();

    const withIcon = screen.getAllByRole('heading', { level: 3 }).filter((title) => title.previousElementSibling?.querySelector('svg'));
    expect(withIcon.map(({ textContent }) => textContent)).toEqual(['Estimation', 'Widest estimates', 'Risks', 'Boundaries']);
  });
});

describe('User Story 2: where the effort goes', () => {
  const headers = () => within(part('Estimation')).getAllByRole('rowheader').map(({ textContent }) => plainSpaces(textContent));

  it('has a row for each area with effort and the way to the final numbers', async () => {
    await start();

    expect(headers()).toHaveLength(9 + 3);
    expect(headers().slice(-3)).toEqual(['Total without warranty', 'Warranty 20 %', 'Total with warranty']);
    expect(areaCells('Testing')).toEqual(['Testing', 'Expected 516.0', 'Share / target 20.4 / 8 %Far off', 'Min 256', 'Most likely 464', 'Max 984']);
    expect(areaCells('Total without warranty')).toEqual([
      'Total without warranty',
      'Expected 2,529.0',
      'Share / target 100 / 100 %',
      'Min 1,346.25',
      'Most likely 2,240',
      'Max 4,868',
    ]);

    await chooseUnit(/^MD/);
    expect(areaCells('Testing')).toEqual(['Testing', 'Expected 64.5', 'Share / target 20.4 / 8 %Far off', 'Min 32', 'Most likely 58', 'Max 123']);
    expect(areaCells('Total without warranty').filter((cell) => !cell?.startsWith('Share'))).toEqual([
      'Total without warranty',
      'Expected 316.1',
      'Min 168.28',
      'Most likely 280',
      'Max 608.5',
    ]);
  });

  it('has a badge only for the two areas that are off their target', async () => {
    await start();

    const root = within(part('Estimation'));
    expect(root.getAllByText(/^(A bit off|Far off)$/).map((badge) => [badge.textContent, badge.closest('[role=row]')?.querySelector('a')?.textContent])).toEqual([
      ['A bit off', 'Backend development'],
      ['Far off', 'Testing'],
    ]);
  });

  it('names the areas without effort below the table, with links to their places', async () => {
    await start();

    const root = within(part('Estimation'));
    expect(plainSpaces(root.getByText('3 areas without effort:').parentElement?.textContent)).toBe(
      '3 areas without effort: Data migration (target 4 %), Documentation, training and handover to customer care (target 3 %), Others (target 0 %)',
    );
    const others = testProject.areas.items.find(({ name }) => name === 'Others');
    expect(root.getByRole('link', { name: 'Others' })).toHaveAttribute('href', `${base}/work-items#area-${others?.id}`);
  });

  it('shows the average until it is hidden or the page is left', async () => {
    const { unmount } = await start();
    const button = (name: string) => within(part('Estimation')).getByRole('button', { name });
    await userEvent.click(button('Show average'));
    expect(areaCells('Testing')[6]).toBe('Average 568.0');
    await userEvent.click(button('Hide average'));
    expect(areaCells('Testing')).toHaveLength(6);

    await userEvent.click(button('Show average'));
    unmount();
    await start();
    expect(button('Show average')).toBeInTheDocument();
    expect(areaCells('Testing')).toHaveLength(6);
  });

  it('names all areas while nothing is estimated', async () => {
    await start({ workItems: [workItem('A', analysis.id)] });

    const root = within(part('Estimation'));
    expect(root.getByText('12 areas without effort:')).toBeInTheDocument();
    expect(root.queryByRole('table')).not.toBeInTheDocument();
    expect(root.queryByRole('button', { name: 'Show average' })).not.toBeInTheDocument();
  });

  it('judges no area while the targets do not total 100 %', async () => {
    await start({ areas: { shareTotal: 90, sharesComplete: false } });

    const root = within(part('Estimation'));
    expect(root.getByText(/because the targets total 90 %/)).toBeInTheDocument();
    expect(root.queryByText(/On target|A bit off|Far off/)).not.toBeInTheDocument();
    expect(todos()).toContain('90 % is the total of the area targets. Change them to total 100 %. Open Areas');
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
    ['to-do', 'To do before you send it'],
    ['estimation', 'Estimation'],
    ['widest-estimates', 'Widest estimates'],
  ])('gives the focus to the part the address names: #%s', async (hash, name) => {
    await start({ at: `${path}#${hash}` });
    await waitFor(() => expect(heading(name)).toHaveFocus());
  });
});

describe('User Story 3: what is left to do', () => {
  it('lists what applies to the project', async () => {
    await start();

    expect(todos()).toEqual([
      '14 of 100 work items have no estimate. The price is too low without them. Estimate them',
      '2 of 11 risks are not rated. The risk range is too low without them. Rate them',
      '1 area is far off its target. Check its estimates or the target. Show the area',
      '9 work items could blow up. Split them, or ask the client. Show the work items',
      '5 assumptions are not confirmed. Ask the client, then make them Constraints. Open Assumptions',
      '1 boundary comes from an outdated document. Check whether it still holds. Open Boundaries',
    ]);
  });

  it.each([
    [/^Estimate them/, 'Work items'],
    [/^Rate them/, 'Risks'],
    [/^Open Boundaries/, 'Boundaries'],
  ])('leads to the section where %s can be done', async (name, section) => {
    await start();
    await userEvent.click(todoLink(name));

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: section })).toHaveFocus());
  });

  it('leads to the assumptions, also when they are folded', async () => {
    window.localStorage.setItem(`drozdimate.collapsed-boundaries.${projectId}`, JSON.stringify(['assumption']));
    await start();
    await userEvent.click(todoLink(/^Open Assumptions/));

    const assumptions = await screen.findByRole('button', { name: 'Assumptions' });
    await waitFor(() => expect(assumptions).toHaveFocus());
    expect(assumptions).toHaveAttribute('aria-expanded', 'true');
  });

  it('leads to a part of this page, also when the same to-do is pressed again', async () => {
    await start();
    for (const [name, title] of [
      [/^Show the area/, 'Estimation'],
      [/^Show the work items/, 'Widest estimates'],
      [/^Show the work items/, 'Widest estimates'],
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

describe('User Story 4: what could move the total', () => {
  const list = (title: string) => {
    const root = screen.getByRole('heading', { name: title }).closest('section');
    if (!root) throw new Error(`No list ${title}`);
    return within(root);
  };
  const cells = (row: HTMLElement) => within(row).getAllByRole('cell').map(({ textContent }) => plainSpaces(textContent));

  it('lists the widest estimates, five first and then all', async () => {
    await start();
    const { getAllByRole, getByRole } = list('Widest estimates');
    const names = () => getAllByRole('rowheader').map((header) => within(header).getByRole('link').textContent);

    expect(names()).toEqual(['Bug fixing', 'Acceptance testing with the utility', 'Suspected leak', 'Receive invoices', 'Automated end-to-end tests']);
    expect(cells(getAllByRole('row')[0])).toEqual(['Min to max MH 80 to 360', 'Expected MH 180.0', 'Gap MH 280', 'Of the project 11.1 %']);
    await userEvent.click(getByRole('button', { name: 'Show all 9' }));
    expect(names().slice(5)).toEqual(['Moving house', 'Functional requirements', 'Design system', 'Send a reading']);
  });

  it('lists the costliest risks inside Risks', async () => {
    await start();
    const { getAllByRole } = list('Costliest on average');

    expect(within(part('Risks')).getByRole('heading', { level: 4, name: 'Costliest on average' })).toBeInTheDocument();
    expect(getAllByRole('link').map(({ textContent }) => textContent)).toEqual([3, 5, 1, 4].map((index) => testProject.risks[index].text));
    expect(cells(getAllByRole('row')[0])).toEqual(['High risk', 'Extra effort MH 177.0', 'Of the project 7.0 %']);
  });

  it('leads to a work item inside something collapsed', async () => {
    const group = workItem('Readings', analysis.id);
    const leak = { ...estimated('Suspected leak', 10, 20, 90), parentWorkItemId: group.id };
    window.localStorage.setItem(`drozdimate.collapsed-work-items.${projectId}`, JSON.stringify([analysis.id, group.id]));
    await start({ workItems: [group, leak] });
    await userEvent.click(list('Widest estimates').getByRole('link', { name: 'Suspected leak' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Suspected leak' })).toHaveFocus());
  });

  it('leads to a risk', async () => {
    await start();
    await userEvent.click(list('Costliest on average').getAllByRole('link')[0]);

    await waitFor(() => expect(screen.getByRole('button', { name: `Move ${shortText(testProject.risks[3].text)}` })).toHaveFocus());
  });

  it('says that nothing stands out', async () => {
    await start({ workItems: narrow(), risks: [risk('Small', { rating: { likelihood: 'likely', impact: 'minor' } })] });

    expect(list('Widest estimates').getByText('Nothing stands out.')).toBeInTheDocument();
    expect(list('Costliest on average').getByText('Nothing stands out.')).toBeInTheDocument();
  });
});

describe('the risks at a glance', () => {
  it('shows the reserve with its percentage and the levels beside the matrix, and opens a cell', async () => {
    await start();
    const root = within(part('Risks'));
    expect(riskFigures()).toBe('Risk reserve404.6 MH16.0 % of the estimate3 High2 Medium4 Low2 not rated');
    const expected = testProject.risks[3].text;
    await userEvent.click(root.getByRole('button', { name: 'Likely, Major, High: 1 risk' }));
    const cell = await screen.findByRole('dialog', { name: 'Likely, Major, High: 1 risk' });
    expect(cell).toHaveTextContent('177.0 MH expected extra effort · Reduce');

    await userEvent.click(within(cell).getByRole('link', { name: expected }));
    await waitFor(() => expect(screen.getByRole('button', { name: `Move ${shortText(expected)}` })).toHaveFocus());
  });

  it.each([
    [5, 'Rare, Minor, Low: 5 risks', 'Low'],
    [6, 'Rare, Minor, Low: 6 risks', '+Low'],
  ])('marks a cell with more than five risks with a plus: %d', async (count, name, text) => {
    await start({ risks: Array.from({ length: count }, (_, index) => risk(`Risk ${index}`, { rating: { likelihood: 'rare', impact: 'minor' } })) });

    expect(within(part('Risks')).getByRole('button', { name })).toHaveTextContent(text);
  });

  it('shows the matrix and says what to do when no risk is rated', async () => {
    await start({ risks: [risk('Bank is late')] });

    expect(riskFigures()).toBe('Risk reserveNo risk reserve yet. Rate a risk to see it.0 High0 Medium0 Low1 not rated');
    expect(within(part('Risks')).getByText('Nothing stands out.')).toBeInTheDocument();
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
    expect(screen.queryByRole('heading', { name: 'Costliest on average' })).not.toBeInTheDocument();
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
    ['About If risks happen', 'Final numbers/If risks happen'],
    ['About the to-dos', 'To do before you send it'],
    ['About Min', 'Estimation/Min'],
    ['About Most likely', 'Estimation/Most likely'],
    ['About Max', 'Estimation/Max'],
    ['About Average', 'Estimation/Average'],
    ['About Expected', 'Estimation/Expected'],
    ['About Share', 'Estimation/Share'],
    ['About the warranty', 'Estimation/Warranty'],
    ['About Widest estimates', 'Widest estimates'],
    ['About Costliest on average', 'Costliest on average'],
    ['About the risk matrix', 'Risks/Matrix'],
  ];

  async function open(button: string) {
    await userEvent.click(screen.getByRole('button', { name: button, hidden: true }));
    return screen.findByRole('dialog', { name: button });
  }

  it('explains every calculated number and every selection with the approved text', async () => {
    await start();
    await userEvent.click(screen.getByRole('button', { name: 'Show average' }));
    for (const [button, text] of icons) {
      expect(shown(await open(button)), button).toEqual(summaryText(text));
      await userEvent.keyboard('{Escape}');
    }
    expect(shown(await open('About the risk reserve'))).toContain(summaryText('Risks/Risk reserve')[0]);
  });

  it('changes an open note with the unit', async () => {
    await start();
    await chooseUnit(/^MD/);

    expect(await open('About Widest estimates')).toHaveTextContent('expected effort: 9.5 MD here.');
  });

  it('changes its notes with a setting, an estimate and a risk', async () => {
    const { api, items, risks, queryClient } = await start();
    api.warranty = 30;
    items.state.items = [...items.state.items, { ...estimated('More', 471, 471, 471) }];
    risks.byOther.edit(testProject.risks[0].text, { rating: { likelihood: 'likely', impact: 'minor' } });
    await queryClient.invalidateQueries();

    await waitFor(() => expect(finalNumbers()[2]).toBe('3,900.1 MH'));
    expect(await open('About the number with warranty of 30 %')).toHaveTextContent('3,000.0 × (1 + 30 %) = 3,900.1 MH');
    await userEvent.keyboard('{Escape}');
    expect(await open('About If risks happen')).toHaveTextContent('1 of 11 risks is not rated and does not count.');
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
  const groups = () =>
    within(part('Boundaries'))
      .getAllByRole('heading', { level: 4 })
      .map((title) => within(title).getByRole('button'))
      .map((button) => `${button.textContent} ${button.getAttribute('aria-expanded') === 'true' ? 'unfolded' : 'folded'}`);
  const atFirst = ['Exclusions 4 unfolded', 'Assumptions 5 folded', 'Constraints 5 folded'];

  it('lists the exclusions in full, and folds the other boundaries', async () => {
    await start();
    expect(groups()).toEqual(atFirst);
    const root = within(part('Boundaries'));
    const texts = (type: Boundary['type']) => testProject.boundaries.filter((entry) => entry.type === type).map(({ text }) => text);
    const links = () => root.getAllByRole('link').map(({ textContent }) => textContent).slice(1);

    expect(links()).toEqual(texts('exclusion'));
    expect(root.getAllByText('Outdated source')).toHaveLength(1);
    await userEvent.click(root.getByRole('button', { name: 'Assumptions 5' }));
    await userEvent.click(root.getByRole('button', { name: 'Constraints 5' }));
    expect(links()).toEqual([...texts('exclusion'), ...texts('assumption'), ...texts('constraint')]);
    for (const explanation of ['What we will not do.', 'What we believe but nobody has confirmed. The estimate relies on it.', 'What we must respect, because it is given or the client asks for it.']) {
      expect(root.getByText(explanation)).toBeVisible();
    }
    // Nothing to read elsewhere or to edit: the page has only the texts, the badge and the buttons of the groups
    expect(root.getAllByRole('button')).toHaveLength(3);
  });

  it('unfolds only the exclusions again on a new visit', async () => {
    const { unmount } = await start();
    await userEvent.click(screen.getByRole('button', { name: 'Exclusions 4' }));
    await userEvent.click(screen.getByRole('button', { name: 'Constraints 5' }));
    unmount();

    await start();
    expect(groups()).toEqual(atFirst);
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
