import { useMemo, useState, type ReactNode } from 'react';
import { changeTick, choosePreset, firstChoice } from './exportChoice';
import { ExportContext, type ExportState, type PrintRequest } from './exportContext';

/**
 * Remembers what the member chose to export until they leave the project or reload the page (017 FR-007).
 * Nothing of it is stored or stands in an address, above all not the note (R-12).
 */
export function ExportProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState(firstChoice);
  const [note, setNote] = useState('');
  const [printRequest, setPrintRequest] = useState<PrintRequest>();

  const state = useMemo<ExportState>(
    () => ({
      choice,
      choosePreset: (preset) => setChoice((current) => choosePreset(current, preset)),
      changeTick: (id, isTicked) => setChoice((current) => changeTick(current, id, isTicked)),
      note,
      setNote,
      printRequest,
      setPrintRequest,
    }),
    [choice, note, printRequest],
  );
  return <ExportContext value={state}>{children}</ExportContext>;
}
