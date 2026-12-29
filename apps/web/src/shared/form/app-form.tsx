'use client';

import { Button } from '@astryxdesign/core/Button';
import { NumberInput, type NumberInputProps } from '@astryxdesign/core/NumberInput';
import { TextInput, type TextInputProps } from '@astryxdesign/core/TextInput';
import { TimeInput, type TimeInputProps } from '@astryxdesign/core/TimeInput';
import { createISOTimeString } from '@astryxdesign/core/utils';
import { isFieldErrorCode } from '@gaffyard/contracts/field-error';
import { createFormHook } from '@tanstack/react-form';
import { useTranslations } from 'next-intl';
import { fieldContext, formContext, useFieldContext, useFormContext } from './app-form-context';
import { endEntry, keepEntryFocus } from './end-entry';

/**
 * The Astryx inputs of the project, bound to TanStack Form (DEC-25, rule F2): each has its own label and
 * shows its own error, so none is wrapped in `Field`. Add an input here when the first form needs it.
 * Needs the messages `fieldErrors`.
 */
export const { useAppForm, withForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField, NumberField, TimeField },
  formComponents: {},
});

type BoundProps = 'value' | 'onChange' | 'onBlur' | 'status' | 'htmlName';

/** The validators give codes. The text for them is in the catalogues (rule I1). */
function useFieldStatus(errors: readonly unknown[]) {
  const t = useTranslations('fieldErrors');
  const code = errors.find(isFieldErrorCode);
  return code === undefined ? {} : { status: { type: 'error' as const, message: t(code) } };
}

function TextField(props: Omit<TextInputProps, BoundProps>) {
  const field = useFieldContext<string>();
  const status = useFieldStatus(field.state.meta.errors);
  return (
    <TextInput
      {...props}
      {...status}
      htmlName={field.name}
      value={field.state.value}
      onChange={(value) => field.handleChange(value)}
      onBlur={field.handleBlur}
    />
  );
}

/**
 * An input that reads what is typed keeps text it cannot read, shows an error of its own and does not
 * report a value. The form must not send the last value it knew, so it gets an error too.
 */
function useEntryError() {
  const field = useFieldContext();
  return (error: object | null) => {
    field.setErrorMap({ onBlur: error ? ('invalid' as const) : undefined });
  };
}

/**
 * Without `hasClear` the input puts the last number back when it is emptied, and with `min` or `max` it
 * changes one that is out of range. A person who presses Save then never sees what was stored. So an empty
 * input is `null`, any number is kept, and the schema says what is wrong. The hint names the limits.
 * `changeAction` is left out, because the form is the only place that a value goes to.
 */
function NumberField(
  props: Omit<NumberInputProps, BoundProps | 'changeAction' | 'hasClear' | 'min' | 'max'>,
) {
  const field = useFieldContext<number | null>();
  const status = useFieldStatus(field.state.meta.errors);
  const onEntryErrorChange = useEntryError();
  return (
    <NumberInput
      {...props}
      {...status}
      hasClear
      htmlName={field.name}
      value={field.state.value}
      onChange={(value: number | null) => field.handleChange(value)}
      onEntryErrorChange={onEntryErrorChange}
    />
  );
}

/** For a time of day as the contract has it, such as `08:30`. No time is an empty text. */
function TimeField(props: Omit<TimeInputProps, BoundProps | 'hasClear' | 'hasSeconds'>) {
  const field = useFieldContext<string>();
  const status = useFieldStatus(field.state.meta.errors);
  const onEntryErrorChange = useEntryError();
  return (
    <TimeInput
      {...props}
      {...status}
      value={createISOTimeString(field.state.value) ?? undefined}
      onChange={(value) => field.handleChange(value ?? '')}
      onEntryErrorChange={onEntryErrorChange}
    />
  );
}

interface SubmitButtonProps {
  readonly label: string;
  /** It was sent, and the next page is on its way. */
  readonly isDone: boolean;
  readonly isDisabled: boolean;
}

/** Shows that the form is being sent, and cannot be pressed again until its page is left (rule F3). */
export function SubmitButton({ label, isDone, isDisabled }: SubmitButtonProps) {
  const form = useFormContext();
  return (
    <form.Subscribe selector={({ isSubmitting }) => isSubmitting}>
      {(isSubmitting) => (
        <Button
          type="submit"
          variant="primary"
          label={label}
          isLoading={isSubmitting || isDone}
          isDisabled={isDisabled}
          onMouseDown={keepEntryFocus}
          onClick={endEntry}
        />
      )}
    </form.Subscribe>
  );
}
