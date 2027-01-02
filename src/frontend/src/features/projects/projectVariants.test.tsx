import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { SortableListRootProps } from '@/components/ui/SortableList';
import type { SortableTreeRootProps } from '@/components/ui/SortableTree';
import { boundary } from '@/test/boundariesServer';
import { anonymousUser, currentUser, problem, server } from '@/test/msw';
import { plainSpaces } from '@/test/plainSpaces';
import { goToSection } from '@/test/projectMenu';
import { estimated, projectId, projectServers, type ProjectContent } from '@/test/projectServers';
import { renderWithRouter } from '@/test/renderWithRouter';
import { risk } from '@/test/risksServer';
import { module, variant } from '@/test/variantsServer';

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

const cards = vi.hoisted(() => ({ root: undefined as Pick<SortableListRootProps<{ id: string }>, 'onMove'> | undefined }));
vi.mock('@/components/ui/SortableList', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui/SortableList')>();
  const { createElement } = await import('react');
  function RecordingRoot<T extends { id: string }>(props: SortableListRootProps<T>) {
    cards.root = props;
    return createElement(actual.SortableList.Root<T>, props);
  }
  return { ...actual, SortableList: { ...actual.SortableList, Root: RecordingRoot } };
});

// A request without an answer is repeated at once instead of after seconds
vi.mock('@/lib/api/idempotency', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/idempotency')>()),
  repeatDelays: [0, 0],
}));

const path = `/projects/${projectId}/variants`;

async function start(content: ProjectContent = {}) {
  const fake = projectServers(content);
  const app = renderWithRouter(routeTree, { initialPath: path });
  // The first page of this file also loads the app, which takes longer on a busy computer
  await screen.findByRole('heading', { level: 2, name: 'Variants' }, { timeout: 4000 });
  return { ...app, fake };
}

const sample = () => {
  const signIn = module('Sign-in', { color: 'violet' });
  const picture = module('Profile picture', { color: 'indigo', description: 'Uploading and storing a photo.' });
  const single = module('Single sign-on', { color: 'blue' });
  return { signIn, picture, single, modules: [signIn, picture, single] };
};

/** The project of FR-033, with a boundary */
function example() {
  const { signIn, picture, single, modules } = sample();
  const accounts = estimated('User accounts', null, null);
  const login = estimated('Login page', accounts, [10, 16, 28], signIn);
  const branch = estimated('Profile picture', accounts, [20, 30, 40], picture);
  const workItems = [
    accounts,
    estimated('Database tables', accounts, [8, 12, 16]),
    login,
    estimated('Logout', accounts, [2, 3, 4], signIn),
    branch,
    estimated('Upload and crop', branch, [10, 14, 24]),
    estimated('Image storage', branch, [6, 8, 16]),
    estimated('Single sign-on', accounts, [12, 20, 40], single),
  ];
  const risks = [risk('Abuse of photos', { moduleId: picture.id }), risk('Login is attacked', { workItemId: login.id })];
  return { modules, workItems, risks, boundaries: [boundary('exclusion', 'No video', { moduleId: picture.id })] };
}

// jsdom knows no container queries, so the actions of wide rows count as hidden, and focus goes to the menu of narrow ones
const action = (name: string) => screen.getByRole('button', { name, hidden: true });
const click = (name: string) => userEvent.click(action(name));
const newInput = () => screen.getByRole('textbox', { name: 'New module' });
const shown = () =>
  within(screen.queryByRole('list', { name: 'Modules' }) ?? document.createElement('div'))
    .queryAllByRole('button', { name: /^Move / })
    .map((handle) => (handle.getAttribute('aria-label') ?? '').slice('Move '.length));
const rowOf = (name: string) => {
  const row = screen.getByRole('button', { name: `Move ${name}` }).closest<HTMLElement>('[data-text-row]');
  if (!row) throw new Error(`No row ${name}`);
  return row;
};
const part = (name: string, of: string) => plainSpaces(rowOf(name).querySelector(`[data-part="${of}"]`)?.textContent ?? '');
/** The row with what is below it, such as a problem */
const entryOf = (name: string) => within(rowOf(name).closest('li') as HTMLElement);
const dialog = () => screen.findByRole('alertdialog');

const card = (name: string) => screen.getByRole('group', { name });
const cardNames = () => within(screen.getByRole('list', { name: 'Variants' })).getAllByRole('group').map((group) => group.querySelector('legend')?.textContent);
const box = (name: string, moduleName: string) => within(card(name)).getByRole('checkbox', { name: new RegExp(`^${moduleName}`) });
const ticked = (name: string) =>
  within(card(name))
    .getAllByRole('checkbox')
    .filter((checkbox) => checkbox.getAttribute('aria-checked') === 'true' || (checkbox as HTMLInputElement).checked).length;
/** The value of a total on a card, such as "32.0 MH 27 to 37 MH" */
const total = (name: string, of: string | RegExp) => plainSpaces(within(card(name)).getByText(of, { selector: 'dt' }).nextElementSibling?.textContent ?? '');

/** The project of FR-033 with both of its variants */
function withVariants() {
  const content = example();
  const [signIn, picture] = content.modules;
  return { ...content, signIn, picture, variants: [variant('Basic user', [signIn]), variant('Full user management', [signIn, picture])] };
}

beforeEach(() => {
  tree.root = undefined;
  window.localStorage.clear();
});

describe('the section without a module', () => {
  it('explains modules, and offers only to add a module', async () => {
    await start();

    expect(await screen.findByRole('heading', { name: 'Offer more than one version of this project' })).toBeInTheDocument();
    expect(screen.getByText(/A module is a piece of the project\..*Work without a module is always included in all variants\./)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Add/ }).map((button) => button.textContent)).toEqual(['Add module']);
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });

  it('gives the focus back when the input is left without a name', async () => {
    await start();
    await userEvent.click(await screen.findByRole('button', { name: 'Add module' }));
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.getByRole('button', { name: 'Add module' })).toHaveFocus());
  });
});

describe('adding modules', () => {
  it('goes on by keyboard, and each gets another color', async () => {
    const { fake } = await start();
    await userEvent.click(await screen.findByRole('button', { name: 'Add module' }));
    await userEvent.keyboard('Sign-in{Enter}Profile picture{Enter}Single sign-on{Enter}');

    expect(shown()).toEqual(['Sign-in', 'Profile picture', 'Single sign-on']);
    expect(newInput()).toHaveFocus();
    await waitFor(() => expect(fake.variants.names()).toEqual(['Sign-in', 'Profile picture', 'Single sign-on']));
    expect(fake.variants.state.modules.map(({ color }) => color)).toEqual(['violet', 'indigo', 'blue']);
    expect(part('Sign-in', 'effort')).toBe('No effort');
    expect(part('Sign-in', 'entries')).toBe('Nothing assigned yet');
  });

  it('refuses a name that is taken, in any case, while it is typed', async () => {
    const { fake } = await start({ modules: sample().modules });
    await click('Add module');
    await userEvent.keyboard('SIGN-IN{Enter}');

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(newInput()).toHaveValue('SIGN-IN');
    expect(fake.variants.state.sent).toEqual([]);
  });

  it('keeps a name that someone else took meanwhile, with the reason, until it is changed', async () => {
    const { fake } = await start({ modules: sample().modules });
    fake.variants.fail('add', { status: 400, code: 'ModuleNameTaken' });
    await click('Add module');
    await userEvent.keyboard('Reports{Enter}{Escape}');

    await waitFor(() => expect(entryOf('Reports').getByText(/Another module has this name\./)).toBeInTheDocument());
    expect(entryOf('Reports').getByRole('button', { name: /^Discard/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Edit Reports' }));
    await userEvent.keyboard('{Control>}a{/Control}Sales{Enter}');
    await waitFor(() => expect(fake.variants.names()).toContain('Sales'));
  });

  it('names the limit', async () => {
    await start({ modules: Array.from({ length: 30 }, (_, index) => module(`Module ${index + 1}`)) });
    await click('Add module');
    await userEvent.keyboard('One more{Enter}');

    expect(screen.getByRole('alert')).toHaveTextContent('A project can have at most 30 modules.');
  });

  it('turns pasted lines into one name', async () => {
    const { fake } = await start();
    await userEvent.click(await screen.findByRole('button', { name: 'Add module' }));
    await userEvent.paste('Profile\npicture');
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(fake.variants.names()).toEqual(['Profile picture']));
  });
});

describe('the row of a module', () => {
  it('shows what it takes, in the chosen unit', async () => {
    await start(example());

    await waitFor(() => expect(part('Sign-in', 'effort')).toBe('20.0 MH'));
    expect(part('Sign-in', 'entries')).toBe('2 work items · 1 risk');
    expect(part('Profile picture', 'effort')).toBe('24.0 MH');
    expect(part('Profile picture', 'entries')).toBe('2 work items · 1 risk · 1 boundary');
    expect(part('Single sign-on', 'effort')).toBe('22.0 MH');

    await userEvent.click(screen.getByRole('radio', { name: /MD/ }));
    expect(part('Single sign-on', 'effort')).toBe('2.8 MD');
  });

  it('keeps the modules usable without the entries, and tries again', async () => {
    const content = example();
    const fake = projectServers(content);
    server.use(http.get('*/api/projects/:id/risks', () => problem(500)));
    renderWithRouter(routeTree, { initialPath: path });

    const message = await screen.findByText(/The entries of the project could not be loaded/, undefined, { timeout: 4000 });
    expect(rowOf('Sign-in').querySelector('[data-part="effort"]')).toBeNull();
    server.use(...fake.risks.handlers);
    await userEvent.click(within(message.closest('[role="alert"]') ?? document.body).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(part('Sign-in', 'effort')).toBe('20.0 MH'));
  });

  it('changes name, description and color, each on its own', async () => {
    const { signIn, modules } = sample();
    const { fake } = await start({ modules });
    await userEvent.click(screen.getByRole('button', { name: 'Edit Sign-in' }));
    await userEvent.keyboard('{Control>}a{/Control}Login{Enter}');
    await waitFor(() => expect(fake.variants.names()).toContain('Login'));

    await userEvent.click(rowOf('Login').querySelector<HTMLElement>('button[data-part="details"]') as HTMLElement);
    const box = await screen.findByRole('textbox', { name: /Description/ });
    expect(box).toHaveAccessibleDescription(/Write it so that it also reads as an exclusion/);
    await userEvent.type(box, 'Name and password');
    await userEvent.click(screen.getByRole('radio', { name: 'Pink' }));
    await userEvent.click(screen.getByRole('button', { name: 'Close the details of Login' }));

    await waitFor(() => expect(fake.variants.find(signIn.id)).toMatchObject({ text: 'Login', description: 'Name and password', color: 'pink' }));
  });

  it('puts the old name back when it is emptied', async () => {
    await start({ modules: sample().modules });
    await userEvent.click(screen.getByRole('button', { name: 'Edit Sign-in' }));
    await userEvent.keyboard('{Control>}a{/Control}{Delete}{Enter}');

    expect(await screen.findByText('A name is required')).toBeInTheDocument();
    expect(shown()).toContain('Sign-in');
  });

  it('moves by a drop', async () => {
    const { signIn, single, modules } = sample();
    const { fake } = await start({ modules });
    act(() => tree.root?.onMove({ id: single.id, groupId: 'modules', parentId: null, afterId: null }));

    expect(shown()).toEqual(['Single sign-on', 'Sign-in', 'Profile picture']);
    await waitFor(() => expect(fake.variants.names()).toEqual(['Single sign-on', 'Sign-in', 'Profile picture']));
    expect(fake.variants.find(signIn.id)).toBeDefined();
  });
});

describe('deleting a module', () => {
  it('says what loses it, deletes it, and leads to the next row', async () => {
    const { fake } = await start(example());
    await click('Delete Profile picture');

    expect(await dialog()).toHaveTextContent(
      '2 work items, 1 risk and 1 boundary will lose this module. They stay. Those without another module will count in every variant. This cannot be undone.',
    );
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Delete module' }));

    await waitFor(() => expect(shown()).toEqual(['Sign-in', 'Single sign-on']));
    expect(fake.variants.state.sent[0]).toMatchObject({ action: 'remove', counts: { workItems: '2', risks: '1', boundaries: '1' } });
    expect(fake.workItems.byName('Profile picture')?.moduleId).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Single sign-on' })).toHaveFocus());
  });

  it('says nothing about entries when there are none', async () => {
    await start({ modules: sample().modules });
    await click('Delete Sign-in');

    expect((await dialog()).textContent).toMatch(/^Delete “Sign-in”\?This cannot be undone\./);
  });

  it('refuses when someone assigned more entries meanwhile, and shows the new numbers', async () => {
    const { signIn, modules } = sample();
    const { fake } = await start({ modules, workItems: [estimated('Login', null, null, signIn), estimated('Logout', null, null)] });
    await click('Delete Sign-in');
    expect(await dialog()).toHaveTextContent('1 work item will lose this module. It stays.');
    fake.workItems.byOther.assign('Logout', signIn.id);
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Delete module' }));

    expect(await within(await dialog()).findByRole('alert')).toHaveTextContent('Nothing was deleted.');
    expect(await dialog()).toHaveTextContent('2 work items will lose this module.');
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Delete module' }));
    await waitFor(() => expect(shown()).toEqual(['Profile picture', 'Single sign-on']));
  });

  it('stays open with the reason when it fails', async () => {
    const { fake } = await start({ modules: sample().modules });
    fake.variants.fail('remove', { status: 409, code: 'ProjectBusy' });
    await click('Delete Sign-in');
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Delete module' }));

    expect(await within(await dialog()).findByRole('alert')).toHaveTextContent('Others are changing this project right now.');
    expect(fake.variants.names()).toContain('Sign-in');
  });

  it('is done when its answer was lost, or someone else was faster', async () => {
    const { fake } = await start({ modules: sample().modules });
    fake.variants.fail('remove', 'lost');
    await click('Delete Sign-in');
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Delete module' }));
    await waitFor(() => expect(shown()).toEqual(['Profile picture', 'Single sign-on']));

    fake.variants.byOther.remove('Profile picture');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    await click('Delete Profile picture');
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Delete module' }));
    await waitFor(() => expect(shown()).toEqual(['Single sign-on']));
  });

  it('explains the section again after the last one', async () => {
    await start({ modules: [module('Sign-in')] });
    await click('Delete Sign-in');
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Delete module' }));

    expect(await screen.findByRole('heading', { name: 'Offer more than one version of this project' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add module' })).toHaveFocus());
  });
});

describe('someone else, and the session', () => {
  it('keeps a typed name of a module that someone else deleted, and can save it as a new one', async () => {
    const { fake } = await start({ modules: sample().modules });
    await userEvent.click(screen.getByRole('button', { name: 'Edit Sign-in' }));
    fake.variants.byOther.remove('Sign-in');
    await userEvent.keyboard('{Control>}a{/Control}Login{Enter}');

    await userEvent.click(await screen.findByRole('button', { name: /Save .*as a new module|Save as new/ }));
    await waitFor(() => expect(fake.variants.names()).toEqual(['Profile picture', 'Single sign-on', 'Login']));
  });

  it('keeps an add while the session has ended, and stores it after the sign-in', async () => {
    const { fake } = await start({ modules: sample().modules });
    fake.variants.fail('add', { status: 401 });
    server.use(anonymousUser());
    await click('Add module');
    await userEvent.keyboard('Reports{Enter}');

    expect(await screen.findByText(/session has ended/i)).toBeInTheDocument();
    expect(shown()).toContain('Reports');
    server.use(currentUser());
    act(() => window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(fake.variants.names()).toContain('Reports'));
  });

  it('leaves the section once a typed name is stored', async () => {
    const { fake } = await start({ modules: sample().modules });
    const release = fake.variants.hold();
    await click('Add module');
    await userEvent.keyboard('Reports{Enter}');
    await goToSection('Risks');
    expect(screen.getByRole('heading', { level: 2, name: 'Variants' })).toBeInTheDocument();
    release();

    expect(await screen.findByRole('heading', { level: 2, name: 'Risks' })).toBeInTheDocument();
    expect(fake.variants.names()).toContain('Reports');
  });
});

describe('the cards of the variants', () => {
  it('appear with the first module, and ask for the first variant', async () => {
    const { fake } = await start({ modules: sample().modules });
    expect(await screen.findByText('Add a variant to choose which modules it contains.')).toBeInTheDocument();
    expect(rowOf('Sign-in').querySelector('[data-part="variants"]')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Add variant' }));
    await userEvent.keyboard('Basic user{Enter}Full user management{Enter}{Escape}');

    expect(cardNames()).toEqual(['Basic user', 'Full user management']);
    expect(ticked('Basic user')).toBe(0);
    expect(within(card('Basic user')).getAllByRole('checkbox')).toHaveLength(3);
    await waitFor(() => expect(fake.variants.variants()).toEqual(['Basic user: ', 'Full user management: ']));
    expect(part('Sign-in', 'variants')).toBe('In no variant');
    expect(screen.queryByText('Shown first')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add variant' })).toHaveFocus();
  });

  it('show the numbers of FR-033, and follow each tick', async () => {
    const { fake } = await start(withVariants());
    await waitFor(() => expect(total('Basic user', 'Expected effort')).toBe('32.0 MH 27 to 37 MH'));
    expect(total('Basic user', 'With 20 % warranty')).toBe('38.4 MH 33 to 44 MH');
    expect(total('Basic user', 'Risk reserve')).toBe('None');
    expect(total('Full user management', 'Expected effort')).toBe('56.0 MH 49 to 63 MH');
    expect(plainSpaces(card('Basic user').textContent ?? '')).toContain('Work in every variant12.0 MH');
    expect(part('Sign-in', 'variants')).toBe('In 2 variants');
    expect(part('Profile picture', 'variants')).toBe('In 1 variant');

    await userEvent.click(box('Basic user', 'Single sign-on'));
    expect(total('Basic user', 'Expected effort')).toMatch(/^54\.0 MH/);
    expect(part('Single sign-on', 'variants')).toBe('In 1 variant');
    await waitFor(() => expect(fake.variants.variants()[0]).toBe('Basic user: Sign-in, Single sign-on'));
    await userEvent.click(box('Basic user', 'Sign-in'));
    await waitFor(() => expect(fake.variants.variants()[0]).toBe('Basic user: Single sign-on'));
    expect(total('Basic user', 'Expected effort')).toMatch(/^34\.0 MH/);
  });

  it('send two quick ticks of one box once, repeat a lost one, and take back a refused one', async () => {
    const { fake } = await start(withVariants());
    const release = fake.variants.hold();
    await userEvent.click(box('Basic user', 'Sign-in'));
    await userEvent.click(box('Basic user', 'Profile picture'));
    await userEvent.click(box('Basic user', 'Profile picture'));
    release();
    await waitFor(() => expect(fake.variants.variants()[0]).toBe('Basic user: '));
    await waitFor(() => expect(fake.variants.state.sent.map(({ body }) => body)).toEqual([{ isIncluded: false }, { isIncluded: false }]));

    fake.variants.fail('include', 'lost');
    await userEvent.click(box('Basic user', 'Sign-in'));
    await waitFor(() => expect(fake.variants.variants()[0]).toBe('Basic user: Sign-in'));
    expect(box('Basic user', 'Sign-in')).toBeChecked();

    fake.variants.fail('include', { status: 409, code: 'ProjectBusy' });
    await userEvent.click(box('Basic user', 'Sign-in'));
    expect(await screen.findByText('The modules of “Basic user” were not changed')).toBeInTheDocument();
    await waitFor(() => expect(box('Basic user', 'Sign-in')).toBeChecked());
  });

  it('rename in place, and refuse a taken name while it is typed', async () => {
    const { fake } = await start(withVariants());
    await userEvent.click(screen.getByRole('button', { name: 'Edit Basic user' }));
    await userEvent.keyboard('{Control>}a{/Control}full USER management{Enter}');
    expect(within(card('Basic user')).getByRole('alert')).toBeInTheDocument();
    await userEvent.keyboard('{Control>}a{/Control}Small{Enter}');

    expect(cardNames()).toEqual(['Small', 'Full user management']);
    await waitFor(() => expect(fake.variants.variants()[0]).toBe('Small: Sign-in'));
    expect(screen.getByRole('button', { name: 'Edit Small' })).toHaveFocus();
  });

  it('keep a name that was refused, with a way to drop it', async () => {
    const { fake } = await start(withVariants());
    await userEvent.click(screen.getByRole('button', { name: 'Edit Basic user' }));
    fake.variants.byOther.renameVariant('Basic user', 'Tiny');
    await userEvent.keyboard('{Control>}a{/Control}Small{Enter}');

    await userEvent.click(await within(card('Small')).findByRole('button', { name: /^Load latest/ }));
    await waitFor(() => expect(cardNames()[0]).toBe('Tiny'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit Tiny' })).toHaveFocus());
  });

  it('copy a variant after it, with the name open', async () => {
    const { fake } = await start(withVariants());
    await userEvent.click(screen.getByRole('button', { name: 'Duplicate Basic user' }));

    const input = await screen.findByRole('textbox', { name: 'Name of Basic user (2)' });
    expect(input).toHaveFocus();
    expect(cardNames()).toEqual(['Basic user', 'Basic user (2)', 'Full user management']);
    await userEvent.keyboard('{Control>}a{/Control}Medium{Enter}');
    await waitFor(() => expect(fake.variants.variants()).toEqual(['Basic user: Sign-in', 'Medium: Sign-in', 'Full user management: Sign-in, Profile picture']));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('mark the first one with a module, and follow a new order', async () => {
    const content = withVariants();
    const { fake } = await start({ ...content, variants: [variant('Nothing extra'), ...content.variants] });
    expect(within(card('Basic user')).getByText('Shown first')).toBeInTheDocument();
    expect(within(card('Nothing extra')).queryByText('Shown first')).not.toBeInTheDocument();

    act(() => cards.root?.onMove({ id: content.variants[1].id, fromIndex: 2, toIndex: 0 }));
    expect(cardNames()).toEqual(['Full user management', 'Nothing extra', 'Basic user']);
    expect(screen.getAllByText('Shown first')).toHaveLength(1);
    expect(within(card('Full user management')).getByText('Shown first')).toBeInTheDocument();
    await waitFor(() => expect(fake.variants.state.variants[0].name).toBe('Full user management'));
  });

  it('offer no eleventh variant', async () => {
    await start({ modules: sample().modules, variants: Array.from({ length: 10 }, (_, index) => variant(`V${index + 1}`)) });

    expect(await screen.findByText('A project can have at most 10 variants.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add variant' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Duplicate V1' }));
    expect(await screen.findByText('“V1” was not duplicated')).toBeInTheDocument();
    expect(cardNames()).toHaveLength(10);
  });

  it('get a row for a module that is added, and lose it with one that is deleted', async () => {
    const { fake } = await start(withVariants());
    await click('Add module');
    await userEvent.keyboard('Reports{Enter}{Escape}');
    await waitFor(() => expect(box('Basic user', 'Reports')).not.toBeChecked());

    await click('Delete Sign-in');
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Delete module' }));
    await waitFor(() => expect(within(card('Basic user')).queryByRole('checkbox', { name: /^Sign-in/ })).not.toBeInTheDocument());
    expect(fake.variants.variants()[0]).toBe('Basic user: ');
    // Its work counts in every variant now
    await waitFor(() => expect(total('Basic user', 'Expected effort')).toMatch(/^32\.0 MH/));
    expect(within(card('Full user management')).getByText('Shown first')).toBeInTheDocument();
  });

  it('say what is not estimated, and when nothing is', async () => {
    const { modules, signIn } = sample();
    await start({
      modules,
      workItems: [estimated('Login', null, null, signIn), estimated('Logout', null, [1, 1, 1], signIn), estimated('Tables', null, null)],
      variants: [variant('Small'), variant('Large', [signIn])],
    });

    await waitFor(() => expect(total('Small', 'Expected effort')).toBe('Nothing estimated'));
    expect(card('Small')).toHaveTextContent('1 work item is not estimated');
    expect(total('Large', 'Expected effort')).toMatch(/^1\.0 MH/);
    expect(card('Large')).toHaveTextContent('2 work items are not estimated');
  });

  it('stay usable without the risks, and show their numbers after another try', async () => {
    const fake = projectServers(withVariants());
    server.use(http.get('*/api/projects/:id/risks', () => problem(500)));
    renderWithRouter(routeTree, { initialPath: path });

    const message = await screen.findByText(/modules and variants show no numbers/, undefined, { timeout: 4000 });
    expect(total('Basic user', 'Expected effort')).toBe('');
    await userEvent.click(box('Basic user', 'Profile picture'));
    await waitFor(() => expect(fake.variants.variants()[0]).toBe('Basic user: Sign-in, Profile picture'));
    server.use(...fake.risks.handlers);
    await userEvent.click(within(message.closest('[role="alert"]') ?? document.body).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(total('Basic user', 'Expected effort')).toMatch(/^56\.0 MH/));
  });

  it('leave the modules usable when they cannot be loaded, and try again', async () => {
    const fake = projectServers(withVariants());
    fake.variants.state.variantsReadStatus = 500;
    renderWithRouter(routeTree, { initialPath: path });

    const message = await screen.findByText('The variants could not be loaded.', undefined, { timeout: 4000 });
    expect(shown()).toEqual(['Sign-in', 'Profile picture', 'Single sign-on']);
    fake.variants.state.variantsReadStatus = undefined;
    await userEvent.click(within(message.closest('[role="alert"]') ?? document.body).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('group', { name: 'Basic user' })).toBeInTheDocument();
  });

  it('share the unit with the Summary', async () => {
    await start(withVariants());
    await userEvent.click(screen.getByRole('radio', { name: /MD/ }));
    await waitFor(() => expect(total('Basic user', 'Expected effort')).toMatch(/^4\.0 MD/));

    await goToSection('Summary');
    expect(await screen.findByRole('radio', { name: /MD/ })).toBeChecked();
  });
});

describe('deleting a variant', () => {
  const confirm = async () => userEvent.click(within(await dialog()).getByRole('button', { name: 'Delete variant' }));

  it('asks, deletes it, and leads to the next card, then to adding one', async () => {
    const { fake } = await start(withVariants());
    await userEvent.click(screen.getByRole('button', { name: 'Delete Basic user' }));
    expect(await dialog()).toHaveTextContent('Delete “Basic user”?No work is deleted, only this choice of modules. This cannot be undone.');
    await confirm();

    await waitFor(() => expect(cardNames()).toEqual(['Full user management']));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Full user management' })).toHaveFocus());
    expect(fake.variants.names()).toHaveLength(3);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Full user management' }));
    await confirm();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add variant' })).toHaveFocus());
  });

  it('stays open with the reason when it fails, and is done when someone else was faster', async () => {
    const { fake } = await start(withVariants());
    fake.variants.fail('removeVariant', { status: 409, code: 'ProjectBusy' });
    await userEvent.click(screen.getByRole('button', { name: 'Delete Basic user' }));
    await confirm();
    expect(await within(await dialog()).findByRole('alert')).toHaveTextContent('Others are changing this project right now.');

    fake.variants.byOther.removeVariant('Basic user');
    await confirm();
    await waitFor(() => expect(cardNames()).toEqual(['Full user management']));
  });

  it('by someone else keeps a name that is being typed', async () => {
    const { fake } = await start(withVariants());
    await userEvent.click(screen.getByRole('button', { name: 'Edit Basic user' }));
    fake.variants.byOther.removeVariant('Basic user');
    await userEvent.keyboard('{Control>}a{/Control}Small{Enter}');

    await userEvent.click(await screen.findByRole('button', { name: 'Save as new variant' }));
    await waitFor(() => expect(fake.variants.variants()).toEqual(['Full user management: Sign-in, Profile picture', 'Small: Sign-in']));
  });
});
