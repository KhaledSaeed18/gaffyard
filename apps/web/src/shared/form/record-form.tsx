'use client';

import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { PageHeader } from '@gaffyard/ui/PageHeader';
import { useStore } from '@tanstack/react-form';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { type ReactNode, type Ref, useEffect, useRef, useState } from 'react';
import { useErrorText } from '@/shared/api/use-error-text';
import { SubmitButton } from './app-form';
import { useFormContext } from './app-form-context';
import { endEntry, keepEntryFocus } from './end-entry';
import { Form } from './form';
import type { Saving } from './use-record-form';

/** Loaded after the page, but not with the first press: a dialog that is there knows where to return the focus. */
const AlertDialog = dynamic(
  () => import('@astryxdesign/core/AlertDialog').then((module) => module.AlertDialog),
  { ssr: false },
);

interface RecordFormProps {
  readonly saving: Saving;
  readonly titleRef?: Ref<HTMLHeadingElement>;
  readonly title: string;
  readonly submitLabel: string;
  /** Offered when somebody else has changed the record in the meantime. Says itself when it fails. */
  readonly onReload?: () => Promise<void>;
  readonly onCancel: () => void;
  /** The fields. */
  readonly children: ReactNode;
}

/**
 * Everything around the fields of a form that fills a page: the title, what went wrong, the buttons, and
 * the questions before something that was typed is lost. Goes below `form.AppForm` of `useRecordForm`.
 * Needs the messages `form` and `apiErrors`.
 */
export function RecordForm({
  saving: { end, errorTitle, error, failures, submit, giveUp, onTyping },
  titleRef,
  title,
  submitLabel,
  onReload,
  onCancel,
  children,
}: RecordFormProps) {
  const t = useTranslations('form');
  const errorText = useErrorText();
  const form = useFormContext();
  const element = useRef<HTMLFormElement>(null);
  const banner = useRef<HTMLDivElement>(null);
  const toldFailures = useRef(0);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isAskingToReload, setIsAskingToReload] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  // Not `isSubmitted` of the form, which is true after a refused try as well.
  const isDirty = useStore(form.store, (state) => !state.isDefaultValue) && !end;
  useLeaveWarning(isDirty);

  useEffect(() => {
    // Not again when the visitor comes back to the page.
    if (failures > toldFailures.current) {
      toldFailures.current = failures;
      // React has marked the fields by now. The banner is for a problem that no field shows (rule I5).
      const field = element.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      (field ?? banner.current)?.focus();
    }
  }, [failures]);

  const leave = () => {
    giveUp();
    onCancel();
  };

  const cancel = () => {
    // From the form itself, which knows a text that was typed last.
    if (form.state.isSubmitting || end) {
      return;
    }
    if (form.state.isDefaultValue) {
      leave();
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
    <>
      <Form ref={element} onInput={onTyping} onSubmit={submit}>
        <VStack gap={4}>
          <PageHeader ref={titleRef} title={title} />
          {error && (
            <Banner
              ref={banner}
              role="alert"
              tabIndex={-1}
              status="error"
              title={errorTitle}
              description={errorText(error)}
              endContent={
                error.code === 'version_conflict' &&
                onReload && (
                  <Button
                    label={t('reload')}
                    size="sm"
                    isLoading={isReloading}
                    onClick={() => (isDirty ? setIsAskingToReload(true) : reload())}
                  />
                )
              }
            />
          )}
          {children}
          <HStack gap={3} wrap="wrap">
            <SubmitButton
              label={submitLabel}
              isDone={end === 'saved'}
              isDisabled={end === 'givenUp'}
            />
            <Button
              label={t('cancel')}
              // What is on its way cannot be taken back.
              isDisabled={isSubmitting || end === 'saved'}
              isLoading={end === 'givenUp'}
              onMouseDown={keepEntryFocus}
              onClick={(event) => {
                endEntry(event);
                cancel();
              }}
            />
          </HStack>
        </VStack>
      </Form>
      <AlertDialog
        isOpen={isLeaving}
        onOpenChange={setIsLeaving}
        title={t('discardTitle')}
        description={t('discardDescription')}
        actionLabel={t('discard')}
        cancelLabel={t('keepEditing')}
        onAction={() => {
          setIsLeaving(false);
          leave();
        }}
      />
      <AlertDialog
        isOpen={isAskingToReload}
        onOpenChange={(isOpen) => {
          if (!isReloading) {
            setIsAskingToReload(isOpen);
          }
        }}
        title={t('discardTitle')}
        description={t('reloadDescription')}
        actionLabel={t('reload')}
        cancelLabel={t('keepEditing')}
        isActionLoading={isReloading}
        onAction={reload}
      />
    </>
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
