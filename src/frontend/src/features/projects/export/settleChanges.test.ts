import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { settleChanges, type SettlingQueue } from './settleChanges';

/** A queue with one change on its way. `finish` ends it, stored or failed */
function busyQueue() {
  let waiting: (() => void)[] = [];
  const state = { isIdle: false, isSettled: false };
  const queue: SettlingQueue = {
    get isIdle() {
      return state.isIdle;
    },
    get isSettled() {
      return state.isSettled;
    },
    whenIdle: (timeout) =>
      new Promise((resolve) => {
        const finish = () => resolve(state.isSettled);
        waiting.push(finish);
        setTimeout(finish, timeout);
        if (state.isIdle) {
          finish();
        }
      }),
  };
  const finish = (isStored: boolean) => {
    Object.assign(state, { isIdle: true, isSettled: isStored });
    waiting.forEach((resolve) => resolve());
    waiting = [];
  };
  return { queue, finish };
}

const doneQueue = (isStored = true) => {
  const { queue, finish } = busyQueue();
  finish(isStored);
  return queue;
};

/** Starts a change that is not in a queue. `finish` answers it */
function startMutation(queryClient: QueryClient) {
  let finish: (isStored: boolean) => void = () => undefined;
  const answer = new Promise<void>((resolve, reject) => {
    finish = (isStored) => (isStored ? resolve() : reject(new Error('Refused')));
  });
  const mutation = queryClient.getMutationCache().build(queryClient, { mutationFn: () => answer, retry: false });
  mutation.execute(undefined).catch(() => undefined);
  return { finish: (isStored: boolean) => finish(isStored) };
}

/** Whether a promise has an answer by now */
async function answerOf(promise: Promise<boolean>) {
  const pending = Symbol('pending');
  await new Promise((resolve) => setTimeout(resolve, 5));
  const answer = await Promise.race([promise, Promise.resolve(pending)]);
  return answer === pending ? 'waits' : answer;
}

describe('settleChanges', () => {
  it('is over at once when nothing is on its way', async () => {
    await expect(settleChanges([doneQueue(), doneQueue(), doneQueue()], new QueryClient(), 60_000)).resolves.toBe(true);
  });

  it('waits for every queue', async () => {
    const [first, second] = [busyQueue(), busyQueue()];
    const settled = settleChanges([first.queue, doneQueue(), second.queue], new QueryClient(), 60_000);

    first.finish(true);
    expect(await answerOf(settled)).toBe('waits');
    second.finish(true);
    expect(await answerOf(settled)).toBe(true);
  });

  it('does not wait for a change that has failed, but says that not everything is stored', async () => {
    await expect(settleChanges([doneQueue(), doneQueue(false)], new QueryClient(), 60_000)).resolves.toBe(false);
  });

  it.each([true, false])('waits for a change outside of the queues that is stored: %s', async (isStored) => {
    const queryClient = new QueryClient();
    const mutation = startMutation(queryClient);
    const settled = settleChanges([doneQueue()], queryClient, 60_000);

    expect(await answerOf(settled)).toBe('waits');
    mutation.finish(isStored);
    expect(await answerOf(settled)).toBe(isStored);
  });

  it('ignores a change that failed before, whose form still shows it', async () => {
    const queryClient = new QueryClient();
    startMutation(queryClient).finish(false);
    await answerOf(Promise.resolve(true));

    await expect(settleChanges([doneQueue()], queryClient, 60_000)).resolves.toBe(true);
  });

  it('waits for a change that starts while it waits', async () => {
    const queryClient = new QueryClient();
    const { queue, finish } = busyQueue();
    const settled = settleChanges([queue], queryClient, 60_000);
    await answerOf(settled);

    const mutation = startMutation(queryClient);
    finish(true);
    expect(await answerOf(settled)).toBe('waits');
    mutation.finish(true);
    expect(await answerOf(settled)).toBe(true);
  });

  it('gives up after 10 seconds', async () => {
    vi.useFakeTimers();
    try {
      const queryClient = new QueryClient();
      startMutation(queryClient);
      const done = vi.fn();
      void settleChanges([busyQueue().queue], queryClient).then(done);

      await vi.advanceTimersByTimeAsync(9_900);
      expect(done).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(100);
      expect(done).toHaveBeenCalledExactlyOnceWith(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
