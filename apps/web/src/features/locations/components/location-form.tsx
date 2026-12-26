'use client';

import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  type Location,
  type LocationInput,
  locationInputSchema,
  locationLimits,
} from '@gaffyard/contracts/location';
import { PageHeader } from '@gaffyard/ui/PageHeader';
import { revalidateLogic, useStore } from '@tanstack/react-form';
import dynamic from 'next/dynamic';
import { useFormatter, useTranslations } from 'next-intl';
import { type Ref, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/shared/api/api-error';
import { useErrorText } from '@/shared/api/use-error-text';
import { useAppForm } from '@/shared/form/app-form';
import { endEntry, keepEntryFocus } from '@/shared/form/end-entry';
import { apiFieldErrors, noFieldErrors, schemaErrors } from '@/shared/form/form-errors';
import { useTenantTimeZone } from '@/shared/i18n/use-tenant-time-zone';
import { OpeningHoursFields } from './opening-hours-fields';

/** Loaded after the page, but not with the first press: a dialog that is there knows where to return the focus. */
const AlertDialog = dynamic(
  () => import('@astryxdesign/core/AlertDialog').then((module) => module.AlertDialog),
  { ssr: false },
);

interface LocationFormProps {
  readonly titleRef?: Ref<HTMLHeadingElement>;
  readonly title: string;
  readonly submitLabel: string;
  readonly defaultValues: LocationInput;
  readonly save: (input: LocationInput) => Promise<Location>;
  /** Of the last try to save. */
  readonly error: ApiError | null;
  /** Offered when somebody else has changed the location in the meantime. Says itself when it fails. */
  readonly onReload?: () => Promise<void>;
  readonly onSaved: (location: Location) => void;
  readonly onCancel: () => void;
}

/**
 * For a new location and for a change of one. It checks with the schema of the contract, first when it
 * is sent and from then on with every change. Cards and fields are side by side where there is room.
 */
export function LocationForm({
  titleRef,
  title,
  submitLabel,
  defaultValues,
  save,
  error,
  onReload,
  onSaved,
  onCancel,
}: LocationFormProps) {
  const t = useTranslations('locations.form');
  const format = useFormatter();
  const timeZone = useTenantTimeZone();
  const element = useRef<HTMLFormElement>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isAskingToReload, setIsAskingToReload] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  /** How often the form was not sent, or came back, because of its fields. */
  const [refusals, setRefusals] = useState(0);
  useEffect(() => {
    // React has marked the fields by now.
    if (refusals > 0) {
      element.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [refusals]);
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: ({ value }) => schemaErrors(locationInputSchema, value) },
    // A text that cannot be read ends the try before the schema has run. The other errors show as well.
    onSubmitInvalid: ({ formApi }) => {
      formApi.validate('submit');
    },
    onSubmit: async ({ value, formApi }) => {
      const location = await save(locationInputSchema.parse(value)).catch((cause) => {
        if (!(cause instanceof ApiError)) {
          throw cause;
        }
        formApi.setErrorMap({ onSubmit: apiFieldErrors(cause) ?? noFieldErrors });
        return null;
      });
      if (location) {
        setIsSaved(true);
        onSaved(location);
      }
    },
  });
  // Not `isSubmitted` of the form, which is true after a refused try as well.
  const isDirty = useStore(form.store, (state) => !state.isDefaultValue) && !isSaved;
  useLeaveWarning(isDirty);

  const submit = async () => {
    // A second press can come before React has drawn the button as loading.
    if (form.state.isSubmitting) {
      return;
    }
    // Only the API knows whether its last answer still holds, and an error would keep the form from asking.
    form.setErrorMap({ onSubmit: noFieldErrors });
    await form.handleSubmit();
    if (!form.state.isFieldsValid) {
      setRefusals((count) => count + 1);
    }
  };

  const cancel = () => {
    // From the form itself, which knows a text that was typed last.
    if (form.state.isDefaultValue || isSaved) {
      onCancel();
    } else {
      setIsLeaving(true);
    }
  };

  const reload = async () => {
    setIsReloading(true);
    await onReload?.().finally(() => {
      setIsReloading(false);
      setIsAskingToReload(false);
    });
  };

  return (
    <form
      ref={element}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <VStack gap={4}>
        <PageHeader ref={titleRef} title={title} />
        {error && (
          <SaveError
            error={error}
            isReloading={isReloading}
            {...(onReload && {
              onReload: () => (isDirty ? setIsAskingToReload(true) : reload()),
            })}
          />
        )}
        <Grid columns={{ minWidth: 280, repeat: 'fit' }} gap={4}>
          <Card padding={4}>
            <VStack gap={3}>
              <Heading level={2}>{t('identity')}</Heading>
              <FormLayout defaultOptionality="required">
                <form.AppField name="name">
                  {(field) => (
                    <field.TextField label={t('name')} description={t('nameHint')} isRequired />
                  )}
                </form.AppField>
                <form.AppField name="prepBays">
                  {(field) => (
                    <field.NumberField
                      label={t('prepBays')}
                      description={t('prepBaysHint', {
                        max: format.number(locationLimits.prepBays),
                      })}
                      isRequired
                      isIntegerOnly
                      hasNumberSteppers
                    />
                  )}
                </form.AppField>
              </FormLayout>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={3}>
              <Heading level={2}>{t('address')}</Heading>
              <FormLayout defaultOptionality="required">
                <form.AppField name="address.street">
                  {(field) => <field.TextField label={t('street')} isRequired />}
                </form.AppField>
                <form.AppField name="address.city">
                  {(field) => <field.TextField label={t('city')} isRequired />}
                </form.AppField>
                <form.AppField name="address.region">
                  {(field) => <field.TextField label={t('region')} isOptional />}
                </form.AppField>
                <form.AppField name="address.postalCode">
                  {(field) => <field.TextField label={t('postalCode')} isOptional />}
                </form.AppField>
              </FormLayout>
            </VStack>
          </Card>
          <Card padding={4}>
            <VStack gap={3}>
              <Heading level={2}>{t('openingHours')}</Heading>
              <Text type="supporting">{t('openingHoursHint', { timeZone })}</Text>
              <OpeningHoursFields form={form} />
            </VStack>
          </Card>
        </Grid>
        <HStack gap={3} wrap="wrap">
          <form.AppForm>
            <form.SubmitButton label={submitLabel} />
          </form.AppForm>
          <Button
            label={t('cancel')}
            onMouseDown={keepEntryFocus}
            onClick={(event) => {
              endEntry(event);
              cancel();
            }}
          />
        </HStack>
      </VStack>
      <AlertDialog
        isOpen={isLeaving}
        onOpenChange={setIsLeaving}
        title={t('discardTitle')}
        description={t('discardDescription')}
        actionLabel={t('discard')}
        cancelLabel={t('keepEditing')}
        onAction={() => {
          setIsLeaving(false);
          onCancel();
        }}
      />
      <AlertDialog
        isOpen={isAskingToReload}
        onOpenChange={setIsAskingToReload}
        title={t('discardTitle')}
        description={t('reloadDescription')}
        actionLabel={t('reload')}
        cancelLabel={t('keepEditing')}
        isActionLoading={isReloading}
        onAction={reload}
      />
    </form>
  );
}

/** Announced, and with the focus when no field has an error (rule I5). */
function SaveError({
  error,
  isReloading,
  onReload,
}: {
  readonly error: ApiError;
  readonly isReloading: boolean;
  readonly onReload?: () => void;
}) {
  const t = useTranslations('locations.form');
  const errorText = useErrorText();
  const banner = useRef<HTMLDivElement>(null);
  const isAboutFields = apiFieldErrors(error) !== null;
  // It is new for each try, because the error is gone while the form is being sent.
  useEffect(() => {
    if (!isAboutFields) {
      banner.current?.focus();
    }
  }, [isAboutFields]);
  return (
    <Banner
      ref={banner}
      role="alert"
      tabIndex={-1}
      status="error"
      title={t('saveError')}
      description={errorText(error)}
      endContent={
        error.code === 'version_conflict' &&
        onReload && (
          <Button label={t('reload')} size="sm" isLoading={isReloading} onClick={onReload} />
        )
      }
    />
  );
}

/** The browser asks before it closes or reloads the page. Links inside the app do not (rule F4). */
function useLeaveWarning(isActive: boolean) {
  useEffect(() => {
    if (!isActive) {
      return;
    }
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [isActive]);
}
