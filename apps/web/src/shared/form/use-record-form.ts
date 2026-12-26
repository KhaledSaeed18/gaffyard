import { useToast } from '@astryxdesign/core/Toast';
import { revalidateLogic } from '@tanstack/react-form';
import { useEffect, useRef, useState } from 'react';
import type { z } from 'zod';
import { ApiError } from '@/shared/api/api-error';
import { useIsShown } from '@/shared/lib/use-is-shown';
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
  readonly isSaved: boolean;
  readonly errorTitle: string;
  /** Of the last attempt. */
  readonly error: ApiError | null;
  /** How often the form was not sent, or came back. */
  readonly failures: number;
  readonly submit: () => Promise<void>;
  /** For each key. An input for a number or a time tells the form only when it is left. */
  readonly onTyping: () => void;
}

/**
 * A form for one record of the API, new or not. It checks with the schema of the contract, first when it
 * is sent and from then on with every change, and shows what the API says at the fields. Give `saving`
 * to `RecordForm`.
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
  const isShown = useIsShown();
  const [isSaved, setIsSaved] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [failures, setFailures] = useState(0);
  const hasTyped = useRef(false);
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
        setIsSaved(true);
        onSaved(saved);
      } catch (cause) {
        if (!(cause instanceof ApiError)) {
          throw cause;
        }
        formApi.setErrorMap({ onSubmit: apiFieldErrors(cause) });
        setError(cause);
        setFailures((count) => count + 1);
        if (!isShown()) {
          // The visitor has gone on. What was typed is still in the form.
          showToast({ type: 'error', body: errorTitle });
        }
      }
    },
  });

  const submit = async () => {
    // A second press can come before React has drawn the button as loading.
    if (form.state.isSubmitting) {
      return;
    }
    // Only the API knows whether its last answer still holds, and an error would keep the form from asking.
    form.setErrorMap({ onSubmit: noFieldErrors });
    setError(null);
    await form.handleSubmit();
  };

  useEffect(() => {
    const { isDefaultValue, isSubmitting } = form.state;
    if (newer && isDefaultValue && !hasTyped.current && !isSubmitting && !isSaved) {
      form.reset(newer.values);
      newer.onTaken();
    }
  });

  const onTyping = () => {
    hasTyped.current = true;
  };
  const saving: Saving = { isSaved, errorTitle, error, failures, submit, onTyping };
  return { form, saving };
}
