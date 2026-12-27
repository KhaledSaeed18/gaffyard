import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SignInForm } from '@/features/sign-in';
import { currentDemoUsers } from '@/shared/auth/mock/demo-users.server';
import { currentSite } from '@/shared/tenant/current-tenant';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('signIn');
  return { title: t('title') };
}

/** The same for every visitor. Which page comes after it is read in the browser. */
export default async function SignInPage() {
  const { locale } = await currentSite();
  const t = await getTranslations('signIn');
  const tRole = await getTranslations('roles');
  const users = await currentDemoUsers();
  return (
    <SignInForm
      locale={locale}
      users={users.map(({ id, name, kind, role }) => ({ id, name, kind, role: tRole(role) }))}
      texts={{
        title: t('title'),
        notice: t('notice'),
        users: t('users'),
        action: t('action'),
        failed: t('failed'),
        failedDescription: t('failedDescription'),
      }}
    />
  );
}
