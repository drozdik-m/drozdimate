import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCollapsedWorkItems } from './useCollapsedWorkItems';

describe('useCollapsedWorkItems', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('starts expanded and remembers what was collapsed, per project', () => {
    const first = renderHook(() => useCollapsedWorkItems('garden'));
    expect(first.result.current.collapsedIds.size).toBe(0);

    act(() => first.result.current.toggle('login'));
    first.unmount();

    expect([...renderHook(() => useCollapsedWorkItems('garden')).result.current.collapsedIds]).toEqual(['login']);
    expect(renderHook(() => useCollapsedWorkItems('house')).result.current.collapsedIds.size).toBe(0);
  });

  it('expands again by a toggle, and several at once', () => {
    const { result } = renderHook(() => useCollapsedWorkItems('garden'));
    act(() => ['a', 'b', 'c'].forEach((id) => result.current.toggle(id)));

    act(() => result.current.toggle('a'));
    act(() => result.current.expand(['b', 'c', 'unknown']));

    expect(result.current.collapsedIds.size).toBe(0);
    expect(window.localStorage.length).toBe(0);
  });

  it('keeps the same set when nothing changes', () => {
    const { result } = renderHook(() => useCollapsedWorkItems('garden'));
    const before = result.current.collapsedIds;

    act(() => result.current.expand(['a']));

    expect(result.current.collapsedIds).toBe(before);
  });

  it('works without storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    const { result } = renderHook(() => useCollapsedWorkItems('garden'));

    act(() => result.current.toggle('login'));

    expect(result.current.collapsedIds.has('login')).toBe(true);
  });
});
