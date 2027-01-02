import { createRootRoute } from '@tanstack/react-router';
import { act, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { Suspense } from 'react';
import { describe, expect, it } from 'vitest';
import { currentUser, defaultEstimationModel, defaultWarrantyModel, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';
import { workItem, workItemsServer } from '@/test/workItemsServer';
import { projectQuery, type WorkItem } from '../api';
import { expectedEffortOf, useProjectEffort, type ProjectEffort } from './useProjectEffort';
import { allWork } from '../variants/useChosenVariant';
import type { WorkItemQueue } from './workItemQueue';
import { WorkItemsProvider } from './WorkItemsProvider';
import { useWorkItemQueue } from './workItemsContext';

const projectId = '0193f0b6-0000-7000-8000-000000000001';
const areaId = '0193f0d0-0000-7000-8000-0000000000a1';
const estimated = (name: string, effort: number): WorkItem => ({
  ...workItem(name, areaId),
  estimate: { optimistic: effort, mostLikely: effort, pessimistic: effort },
});

async function start(items: readonly WorkItem[], { failing = false } = {}) {
  const fake = workItemsServer(items);
  fake.state.readStatus = failing ? 500 : undefined;
  server.use(
    currentUser(),
    http.get('*/api/projects/:id', () => HttpResponse.json({ id: projectId, name: 'Shop', version: 'v1', estimation: defaultEstimationModel, ...defaultWarrantyModel })),
    ...fake.handlers,
  );
  const seen: { efforts: ProjectEffort[]; queue?: WorkItemQueue } = { efforts: [] };
  function Probe() {
    seen.queue = useWorkItemQueue();
    seen.efforts.push(useProjectEffort(projectId, allWork));
    return <p>Section</p>;
  }
  const rootRoute = createRootRoute({
    staticData: { breadcrumb: 'none' },
    loader: ({ context }) => (context as { queryClient: ReturnType<typeof renderWithRouter>['queryClient'] }).queryClient.ensureQueryData(projectQuery(projectId)),
    component: () => (
      <Suspense>
        <WorkItemsProvider projectId={projectId}>
          <Probe />
        </WorkItemsProvider>
      </Suspense>
    ),
  });
  renderWithRouter(rootRoute);
  await screen.findByText('Section');
  const last = () => seen.efforts[seen.efforts.length - 1];
  return { fake, seen, last, expected: () => expectedEffortOf(last()) };
}

describe('useProjectEffort', () => {
  it('is loading first, then adds up the estimates', async () => {
    const { seen, last, expected } = await start([estimated('Login', 8), estimated('Report', 2.5), workItem('Later', areaId)]);
    expect(seen.efforts[0].state).toBe('loading');
    expect(expectedEffortOf(seen.efforts[0])).toBeUndefined();

    await waitFor(() => expect(expected()).toBe(10.5));
    expect(last()).toMatchObject({ total: { leafCount: 3, missingCount: 1 }, settings: { rangeConfidence: 80 } });
  });

  it('tells "nothing estimated" from an estimate of 0', async () => {
    const nothing = await start([workItem('Login', areaId)]);
    await waitFor(() => expect(nothing.expected()).toBeNull());
  });

  it('knows an estimate of 0', async () => {
    const zero = await start([estimated('Login', 0)]);
    await waitFor(() => expect(zero.expected()).toBe(0));
  });

  it('has nothing estimated without work items', async () => {
    const empty = await start([]);
    await waitFor(() => expect(empty.expected()).toBeNull());
  });

  it('can be asked for again after it failed', async () => {
    const { fake, last, expected } = await start([estimated('Login', 8)], { failing: true });
    await waitFor(() => expect(last().state).toBe('failed'));
    expect(expected()).toBeUndefined();

    fake.state.readStatus = undefined;
    const failed = last();
    act(() => failed.state === 'failed' && failed.onRetry());
    await waitFor(() => expect(expected()).toBe(8));
  });

  it('includes changes that are on their way', async () => {
    const login = estimated('Login', 8);
    const { fake, seen, expected } = await start([login, estimated('Report', 2)]);
    await waitFor(() => expect(expected()).toBe(10));
    const release = fake.hold();

    act(() => seen.queue?.estimate(login.id, { optimistic: '20', mostLikely: '20', pessimistic: '20' }));
    expect(expected()).toBe(22);
    act(() => seen.queue?.remove(login.id));
    expect(expected()).toBe(2);
    release();
    await waitFor(() => expect(seen.queue?.isSettled).toBe(true));
    expect(expected()).toBe(2);
  });
});
