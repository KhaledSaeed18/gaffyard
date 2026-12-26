import { useToast } from '@astryxdesign/core/Toast';
import { revalidateLogic } from '@tanstack/react-form';
import { useEffect, useRef, useState } from 'react';
import type { z } from 'zod';
import { ApiError } from '@/shared/api/api-error';
import { useVisitorPlace } from '@/shared/lib/visitor-place';
import { useAppForm } from './app-form';
import { apiFieldErrors, noFieldErrors, schemaErrors } from './form-errors';

interface RecordFormOptions<Values, Saved> {
  readonly defaultValues: Values;
  /** The input schema of the contract (rule F1). */
  readonly schema: z.ZodType<Values>;
  /** Fails with an `ApiError`. */
  readonly save: (values: Values) => Promise<Saved>;
  readonly onSaved: (saved: Saved) => void;
  /** That nothing was saved, such as `The location was not saved`. */
  readonly errorTitle: string;
  /** For a record that has a newer version than the one the form started from. */
  readonly newer?:
    | {
        readonly values: Values;
        /** The form has them now, because the visitor had not changed anything yet. */
        readonly onTaken: () => void;
      }
    | undefined;
}

/** What `RecordForm` shows of the attempts to save. */
export interface Saving {
  /** The form was saved or given up. It does nothing any more until its page is left. */
  readonly end: 'saved' | 'givenUp' | null;
  readonly errorTitle: string;
  /** Of the last attempt. */
  readonly error: ApiError | null;
  /** How often the form was not sent, or came back. */
  readonly failures: number;
  readonly submit: () => Promise<void>;
  readonly giveUp: () => void;
  /** For each key. An input for a number or a time tells the form only when it is left. */
  readonly onTyping: () => void;
}

/**
 * A form for one record of the API, new or not. It checks with the schema of the contract, first when it
 * is sent and from then on with every change, and shows what the API says at the fields. Give `saving`
 * to `RecordForm`.
 *
 * After it was saved or given up it stays busy, because the next page can take seconds to come. A second
 * press would save the record again. `useFormVisit` makes the form a new one.
 */
export function useRecordForm<Values extends object, Saved>({
  defaultValues,
  schema,
  save,
  onSaved,
  errorTitle,
  newer,
}: RecordFormOptions<Values, Saved>) {
  const showToast = useToast();
  const placeOf = useVisitorPlace();
  const [end, setEnd] = useState<Saving['end']>(null);
  /** The same, for a press that comes before React has drawn it. */
  const hasEnded = useRef(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [failures, setFailures] = useState(0);
  const hasTyped = useRef(false);
  const finish = (how: 'saved' | 'givenUp') => {
    hasEnded.current = true;
    setEnd(how);
  };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: ({ value }) => schemaErrors(schema, value) },
    // A text that cannot be read ends the try before the schema has run. The other errors show as well.
    onSubmitInvalid: ({ formApi }) => {
      formApi.validate('submit');
      setFailures((count) => count + 1);
    },
    onSubmit: async ({ value, formApi }) => {
      try {
        const saved = await save(schema.parse(value));
        finish('saved');
        onSaved(saved);
      } catch (cause) {
        if (!(cause instanceof ApiError)) {
          throw cause;
        }
        formApi.setErrorMap({ onSubmit: apiFieldErrors(cause) });
        setError(cause);
        setFailures((count) => count + 1);
        if (placeOf() !== 'here') {
          // The visitor has gone on. What was typed is still in the form.
          showToast({ type: 'error', body: errorTitle });
        }
      }
    },
  });

  const submit = async () => {
    // A second press can come before React has drawn the button as loading.
    if (form.state.isSubmitting || hasEnded.current) {
      return;
    }
    // Only the API knows whether its last answer still holds, and an error would keep the form from asking.
    form.setErrorMap({ onSubmit: noFieldErrors });
    setError(null);
    await form.handleSubmit();
  };

  useEffect(() => {
    const { isDefaultValue, isSubmitting } = form.state;
    if (newer && isDefaultValue && !hasTyped.current && !isSubmitting && !end) {
      form.reset(newer.values);
      newer.onTaken();
    }
  });

  const onTyping = () => {
    hasTyped.current = true;
  };
  const giveUp = () => finish('givenUp');
  const saving: Saving = { end, errorTitle, error, failures, submit, giveUp, onTyping };
  return { form, saving };
}
