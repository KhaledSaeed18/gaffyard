'use client';

import { Button } from '@astryxdesign/core/Button';
import { TextInput, type TextInputProps } from '@astryxdesign/core/TextInput';
import { createFormHook } from '@tanstack/react-form';
import { fieldContext, formContext, useFieldContext, useFormContext } from './app-form-context';

type BoundProps = 'value' | 'onChange' | 'onBlur' | 'status' | 'htmlName';

function messageOf(error: unknown): string {
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && error !== null && 'message' in error)
    return String(error.message);
  return 'Invalid value';
}

function TextField(props: Omit<TextInputProps, BoundProps>) {
  const field = useFieldContext<string>();
  const { errors, isTouched } = field.state.meta;
  const showsError = isTouched && errors.length > 0;
  return (
    <TextInput
      {...props}
      htmlName={field.name}
      value={field.state.value}
      onChange={field.handleChange}
      onBlur={field.handleBlur}
      {...(showsError && { status: { type: 'error', message: messageOf(errors[0]) } })}
    />
  );
}

function SubmitButton({ label }: { label: string }) {
  const form = useFormContext();
  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <Button type="submit" variant="primary" label={label} isLoading={isSubmitting} />
      )}
    </form.Subscribe>
  );
}

export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField },
  formComponents: { SubmitButton },
});
