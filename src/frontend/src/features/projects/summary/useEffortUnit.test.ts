import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEffortUnit } from './useEffortUnit';

const storageKey = 'drozdimate.effort-unit';

describe('useEffortUnit', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('starts with man-hours and remembers a change', () => {
    const first = renderHook(() => useEffortUnit());
    expect(first.result.current[0]).toBe('mh');

    act(() => first.result.current[1]('md'));
    expect(first.result.current[0]).toBe('md');
    first.unmount();

    expect(window.localStorage.getItem(storageKey)).toBe('md');
    expect(renderHook(() => useEffortUnit()).result.current[0]).toBe('md');
  });

  it('starts with man-hours when something else is stored', () => {
    window.localStorage.setItem(storageKey, 'weeks');

    expect(renderHook(() => useEffortUnit()).result.current[0]).toBe('mh');
  });

  it('works without storage', () => {
    const blocked = () => {
      throw new DOMException('Blocked', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    const { result } = renderHook(() => useEffortUnit());
    expect(result.current[0]).toBe('mh');

    act(() => result.current[1]('md'));

    expect(result.current[0]).toBe('md');
  });
});
