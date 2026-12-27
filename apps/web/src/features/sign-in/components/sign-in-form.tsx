'use client';

import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { Locale } from '@gaffyard/contracts/locale';
import type { UserId, UserKind } from '@gaffyard/contracts/session';
import { useEffect, useRef, useState } from 'react';
import { auth } from '@/shared/auth/auth';
import { addressAfterSignIn } from '@/shared/auth/return-to';
import { Form } from '@/shared/form/form';
import { useGoOn } from '@/shared/lib/visitor-place';

interface SignInFormProps {
  readonly locale: Locale;
  readonly users: readonly {
    readonly id: UserId;
    readonly name: string;
    readonly kind: UserKind;
    /** In the language of the page. */
    readonly role: string;
  }[];
  /** As props, because the message runtime would be a large part of this page (DEC-39). */
  readonly texts: {
    readonly title: string;
    readonly notice: string;
    readonly users: string;
    readonly action: string;
    readonly failed: string;
    readonly failedDescription: string;
  };
}

/**
 * Signing in to the demo: a choice of its users in place of a name and a password. M8 replaces this form
 * together with the adapter behind `auth`.
 */
export function SignInForm({ locale, users, texts }: SignInFormProps) {
  const [chosen, setChosen] = useState<string>(users[0]?.id ?? '');
  const [isPending, setIsPending] = useState(false);
  /** A new object for each failure, so that the message gets the focus each time. */
  const [failure, setFailure] = useState<object>();
  const banner = useRef<HTMLDivElement>(null);
  const goOn = useGoOn(() => setIsPending(false));

  useEffect(() => {
    if (failure) {
      banner.current?.focus();
    }
  }, [failure]);

  const submit = async () => {
    const user = users.find(({ id }) => id === chosen);
    if (!user) {
      return;
    }
    setIsPending(true);
    setFailure(undefined);
    try {
      await auth.signIn({ userId: user.id });
    } catch {
      setIsPending(false);
      setFailure({});
      return;
    }
    // A new document, and not a page of the router: Next.js keeps earlier pages with their state, and
    // what it has loaded ahead, and both can belong to the user before this one.
    goOn(() =>
      window.location.assign(addressAfterSignIn(window.location.search, locale, user.kind)),
    );
  };

  return (
    <Form onSubmit={submit}>
      <VStack gap={4} hAlign="stretch">
        <VStack gap={1}>
          <Heading level={1}>{texts.title}</Heading>
          <Text type="supporting">{texts.notice}</Text>
        </VStack>
        {failure && (
          <Banner
            ref={banner}
            role="alert"
            tabIndex={-1}
            status="error"
            title={texts.failed}
            description={texts.failedDescription}
          />
        )}
        <RadioList label={texts.users} value={chosen} onChange={setChosen}>
          {users.map(({ id, name, role }) => (
            <RadioListItem key={id} value={id} label={name} description={role} />
          ))}
        </RadioList>
        <Button type="submit" variant="primary" label={texts.action} isLoading={isPending} />
      </VStack>
    </Form>
  );
}
