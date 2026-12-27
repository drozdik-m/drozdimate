import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCollapsedIds } from './useCollapsedIds';

describe('useCollapsedIds', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('starts expanded and remembers what was collapsed, per project', () => {
    const first = renderHook(() => useCollapsedIds('work-items', 'garden'));
    expect(first.result.current.collapsedIds.size).toBe(0);

    act(() => first.result.current.toggle('login'));
    first.unmount();

    expect([...renderHook(() => useCollapsedIds('work-items', 'garden')).result.current.collapsedIds]).toEqual(['login']);
    expect(renderHook(() => useCollapsedIds('work-items', 'house')).result.current.collapsedIds.size).toBe(0);
  });

  it('keeps the lists of a project apart, under the storage key that work items have always had', () => {
    const { result } = renderHook(() => useCollapsedIds('work-items', 'garden'));
    act(() => result.current.toggle('login'));

    expect(window.localStorage.getItem('drozdimate.collapsed-work-items.garden')).toBe('["login"]');
    expect(renderHook(() => useCollapsedIds('boundaries', 'garden')).result.current.collapsedIds.size).toBe(0);
  });

  it('expands again by a toggle, and several at once', () => {
    const { result } = renderHook(() => useCollapsedIds('work-items', 'garden'));
    act(() => ['a', 'b', 'c'].forEach((id) => result.current.toggle(id)));

    act(() => result.current.toggle('a'));
    act(() => result.current.expand(['b', 'c', 'unknown']));

    expect(result.current.collapsedIds.size).toBe(0);
    expect(window.localStorage.length).toBe(0);
  });

  it('keeps the same set when nothing changes', () => {
    const { result } = renderHook(() => useCollapsedIds('work-items', 'garden'));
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
    const { result } = renderHook(() => useCollapsedIds('work-items', 'garden'));

    act(() => result.current.toggle('login'));

    expect(result.current.collapsedIds.has('login')).toBe(true);
  });
});
