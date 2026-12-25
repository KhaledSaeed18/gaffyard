'use client';

import { FormLayout } from '@astryxdesign/core/FormLayout';
import { type CreateLocation, createLocationSchema } from '@spike/contracts/locations';
import { useMutation } from '@tanstack/react-query';
import { useAppForm } from '@/shared/lib/app-form';
import { toFormErrors } from '@/shared/lib/form-errors';
import { locationMutations } from '../api/locations';

const defaultValues: CreateLocation = { name: '', code: '' };

export function CreateLocationForm() {
  const create = useMutation(locationMutations.create());
  const form = useAppForm({
    defaultValues,
    validators: {
      onSubmit: createLocationSchema,
      onSubmitAsync: async ({ value }) => {
        try {
          await create.mutateAsync(value);
          return null;
        } catch (error) {
          return toFormErrors(error);
        }
      },
    },
    onSubmit: ({ formApi }) => formApi.reset(),
  });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <FormLayout>
        <form.AppField name="name">
          {(field) => <field.TextField label="Name" isRequired />}
        </form.AppField>
        <form.AppField name="code">
          {(field) => <field.TextField label="Code" isRequired />}
        </form.AppField>
        <form.AppForm>
          <form.SubmitButton label="Add location" />
        </form.AppForm>
      </FormLayout>
    </form>
  );
}
