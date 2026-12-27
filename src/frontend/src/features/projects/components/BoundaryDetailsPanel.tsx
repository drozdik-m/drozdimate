import { Link as RouterLink } from '@tanstack/react-router';
import { useEffect } from 'react';
import type { SelectOption } from '@/components/ui/Field';
import { InlineError } from '@/components/ui/InlineError';
import { Link } from '@/components/ui/Link';
import { LoadingState } from '@/components/ui/LoadingState';
import { useAppForm } from '@/lib/forms';
import type { Boundary, ProjectDocumentListItem } from '../api';
import { fieldWords, type BoundaryField } from '../boundaries/boundaryMessages';
import { shortText } from '../boundaries/shortText';
import type { ChangeFailure } from '../changes/pendingChange';
import { boundaryDescriptionMaxLength } from '../limits';
import { boundaryDescriptionFormSchema } from '../schemas';
import styles from './BoundaryDetailsPanel.module.scss';
import { DescriptionEditor, type DescriptionEditorProps } from './DescriptionEditor';
import { FailureActions, type FailureHandlers } from './FailureActions';

/** The documents to choose a source from */
export type SourceDocuments =
  | { state: 'loading' }
  | { state: 'failed'; onRetry: () => void; retrying: boolean }
  | { state: 'loaded'; items: readonly ProjectDocumentListItem[] };

export interface BoundaryDetailsPanelProps extends Pick<DescriptionEditorProps, 'onStore' | 'onClose' | 'onDraftChange' | 'focusOnMount' | 'resume'> {
  boundary: Boundary;
  projectId: string;
  documents: SourceDocuments;
  /** Stores the choice at once; `null` removes the source */
  onSourceChange: (documentId: string | null) => void;
  /** Why the description is not stored */
  failure?: ChangeFailure;
  actions: FailureHandlers<BoundaryField>;
}

/** The description and the source of a boundary, unfolded below its row. Each is stored on its own (research R-14) */
export function BoundaryDetailsPanel({
  boundary,
  projectId,
  documents,
  onSourceChange,
  failure,
  actions,
  ...editor
}: BoundaryDetailsPanelProps) {
  const name = shortText(boundary.text);

  return (
    <DescriptionEditor
      {...editor}
      name={name}
      description={boundary.description}
      version={boundary.version}
      schema={boundaryDescriptionFormSchema}
      maxLength={boundaryDescriptionMaxLength}
      closeLabel={`Close the details of ${name}`}
      className={styles.Root}
    >
      {failure && (
        <div className={styles.Failure}>
          <FailureActions id={boundary.id} what={fieldWords('description', boundary.text)} field="description" failure={failure} actions={actions} />
        </div>
      )}
      <div className={styles.Source}>
        {documents.state === 'loading' && <LoadingState label="Loading the documents…" />}
        {documents.state === 'failed' && (
          <InlineError
            message="The documents could not be loaded, so the source cannot be changed now."
            onRetry={documents.onRetry}
            retrying={documents.retrying}
          />
        )}
        {documents.state === 'loaded' &&
          (documents.items.length === 0 ? (
            <p className={styles.NoDocuments}>
              This project has no documents yet. A boundary can have one as its source. Add it in{' '}
              <Link href={`/projects/${projectId}/documents`} render={<RouterLink to="/projects/$projectId/documents" params={{ projectId }} />}>
                Documents
              </Link>
              .
            </p>
          ) : (
            <SourceForm name={name} source={boundary.sourceDocumentId} documents={documents.items} onChange={onSourceChange} />
          ))}
      </div>
    </DescriptionEditor>
  );
}

interface SourceFormProps {
  name: string;
  source: string | null;
  documents: readonly ProjectDocumentListItem[];
  onChange: (documentId: string | null) => void;
}

/** A form of its own, so a description over the limit does not block the choice */
function SourceForm({ name, source, documents, onChange }: SourceFormProps) {
  const form = useAppForm({ defaultValues: { source } });
  const options: SelectOption<string>[] = [
    { value: null, label: 'No source' },
    ...documents.map((document) => ({
      value: document.id,
      label: document.name,
      mark: document.state === 'outdated' ? 'Outdated' : undefined,
    })),
  ];

  // Another choice from outside, or the stored one again after a refusal
  useEffect(() => {
    if (form.state.values.source !== source) {
      form.reset({ source });
    }
  }, [form, source]);

  return (
    <form.AppField name="source" listeners={{ onChange: ({ value }) => value !== source && onChange(value) }}>
      {(field) => (
        <field.SelectField
          label="Source"
          labelContext={name}
          options={options}
          // A document that is not in the list
          placeholder="Source document"
          description="The document it comes from. It is stored as soon as you choose it."
        />
      )}
    </form.AppField>
  );
}
