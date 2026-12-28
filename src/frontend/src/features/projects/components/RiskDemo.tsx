import { useCallback, useMemo, useState } from 'react';
import { SortableTree } from '@/components/ui/SortableTree';
import { cx } from '@/lib/cx';
import type { Risk } from '../api';
import type { RiskField, RiskStatus } from '../risks/pendingRisks';
import { effortOfRisk } from '../risks/riskEffort';
import { draggableGroup } from '../textList/draggableGroup';
import { statusOf } from '../textList/pendingTexts';
import { duplicateItem, oneGroup } from '../textList/textList';
import styles from './RiskDemo.module.scss';
import { RiskDetailsPanel } from './RiskDetailsPanel';
import { RiskRow, type RiskRowActions } from './RiskRow';
import { RiskRows } from './RiskRows';
import { demoBoundaries, demoEffort, demoRiskActions, demoTarget, demoWorkItems } from './riskDemoData';

// Stories only: a list of risks, whose changes are kept here, as the page does with its queue

export interface RiskDemoProps {
  risks: Risk[];
  statuses?: Record<string, Partial<RiskStatus>>;
  /** `null` when nothing is estimated */
  expectedEffort?: number | null;
  /** The width of the list; the whole width by default */
  width?: 'phone' | 'tablet' | 'desktop';
  touch?: boolean;
}

const stored: RiskStatus = { isNew: false, isSaving: false, isGone: false };
const grouping = oneGroup<Risk>();
const listId = 'risks';

export function RiskDemo({ risks: initial, statuses = {}, expectedEffort = demoEffort, width, touch }: RiskDemoProps) {
  const [risks, setRisks] = useState(initial);
  const [detailsOf, setDetailsOf] = useState<string>();
  /** The copy whose text opens by itself */
  const [openTextOf, setOpenTextOf] = useState<string>();

  const statusMap = useMemo(() => new Map(Object.entries(statuses).map(([id, status]) => [id, { ...stored, ...status }])), [statuses]);
  const groups = useMemo(() => [draggableGroup({ id: listId, label: 'Risks' }, risks, statusMap)], [risks, statusMap]);

  const edit = useCallback(
    (id: string, change: Partial<Risk>) => setRisks((current) => current.map((risk) => (risk.id === id ? { ...risk, ...change } : risk))),
    [],
  );

  const actions = useMemo<RiskRowActions>(
    () => ({
      ...demoRiskActions,
      onChangeText: (id, text) => edit(id, { text }),
      onTextEditing: (id, editing) => {
        if (!editing) {
          setOpenTextOf((current) => (current === id ? undefined : current));
        }
      },
      onDuplicate: (id) => {
        const copyId = crypto.randomUUID();
        setRisks((current) => [...duplicateItem(current, id, copyId, grouping)]);
        setOpenTextOf(copyId);
      },
      onDetails: (id) => setDetailsOf((current) => (current === id ? undefined : id)),
      onDelete: (id) => setRisks((current) => current.filter((risk) => risk.id !== id)),
    }),
    [edit],
  );

  const move = (id: string, afterId: string | null) =>
    setRisks((current) => {
      const moved = current.find((risk) => risk.id === id);
      const rest = current.filter((risk) => risk.id !== id);
      const place = rest.findIndex((risk) => risk.id === afterId) + 1;
      return moved ? [...rest.slice(0, place), moved, ...rest.slice(place)] : current;
    });

  return (
    <div className={cx(width && styles[width], touch && styles.touch)}>
      <RiskRows groups={groups} onMove={({ id, afterId }) => move(id, afterId)}>
        <SortableTree.Group id={listId} label="Risks" heading={null}>
          {risks.length > 0 &&
            risks.map((risk) => (
              <RiskRow
                key={risk.id}
                risk={risk}
                projectId="demo"
                effort={effortOfRisk(risk, expectedEffort).expected}
                workItem={demoTarget(risk.workItemId)}
                boundary={demoTarget(risk.boundaryId)}
                status={statusOf<RiskField>(statusMap, risk.id)}
                actions={actions}
                textOpen={openTextOf === risk.id}
                detailsOpen={detailsOf === risk.id}
              >
                {detailsOf === risk.id && (
                  <RiskDetailsPanel
                    risk={risk}
                    projectId="demo"
                    expectedEffort={expectedEffort}
                    focusOnMount
                    onClose={() => setDetailsOf(undefined)}
                    onDraftChange={() => undefined}
                    onDescribe={(description) => edit(risk.id, { description })}
                    onRate={(rating) => edit(risk.id, { rating })}
                    onSetImpactMh={(impactMh) => edit(risk.id, { impactMh })}
                    onRespond={(response) => edit(risk.id, { response })}
                    onNoteResponse={(responseNote) => edit(risk.id, { responseNote })}
                    onLinkWorkItem={(workItemId) => edit(risk.id, { workItemId })}
                    onLinkBoundary={(boundaryId) => edit(risk.id, { boundaryId })}
                    workItems={{ state: 'loaded', options: demoWorkItems }}
                    boundaries={{ state: 'loaded', options: demoBoundaries }}
                    status={statusOf<RiskField>(statusMap, risk.id)}
                    actions={actions}
                  />
                )}
              </RiskRow>
            ))}
        </SortableTree.Group>
      </RiskRows>
    </div>
  );
}
