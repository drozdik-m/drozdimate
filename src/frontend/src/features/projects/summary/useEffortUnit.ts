import { useCallback, useState } from 'react';
import { effortUnits, type EffortUnit } from './effortUnit';

const storageKey = 'drozdimate.effort-unit';

function read(): EffortUnit {
  try {
    const stored = window.localStorage.getItem(storageKey);
    return effortUnits.find((unit) => unit === stored) ?? 'mh';
  } catch {
    // Storage may be blocked
    return 'mh';
  }
}

function write(unit: EffortUnit) {
  try {
    window.localStorage.setItem(storageKey, unit);
  } catch {
    // Only the memory across visits is lost
  }
}

/** The unit in which the Summary shows effort. This device remembers it for all projects (015 FR-005) */
export function useEffortUnit(): [EffortUnit, (unit: EffortUnit) => void] {
  const [unit, setUnit] = useState(read);
  const change = useCallback((next: EffortUnit) => {
    setUnit(next);
    write(next);
  }, []);
  return [unit, change];
}
