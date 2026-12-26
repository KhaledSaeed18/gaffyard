import { getTranslations } from 'next-intl/server';
import type { ComponentProps } from 'react';
import { LanguageSwitch } from '@/shared/i18n/language-switch';
import { locales } from '@/shared/i18n/locales';
import { currentSite } from '@/shared/tenant/current-tenant';
import { ColorModeSwitch } from '@/shared/theme/color-mode-switch';

/** The colour mode and the language, which every shell has. */
export async function Preferences({
  orientation,
}: Pick<ComponentProps<typeof ColorModeSwitch>, 'orientation'>) {
  const { tenant, locale } = await currentSite();
  const tMode = await getTranslations('colorMode');
  const tLanguage = await getTranslations('language');
  const others = tenant.locales.filter((offered) => offered !== locale);
  return (
    <>
      <ColorModeSwitch
        orientation={orientation}
        label={tMode('label')}
        options={{ light: tMode('light'), dark: tMode('dark'), system: tMode('system') }}
      />
      {others.length > 0 && (
        <LanguageSwitch
          label={tLanguage('label')}
          languages={others.map((other) => ({
            locale: other,
            lang: locales[other].lang,
            name: locales[other].name,
          }))}
        />
      )}
    </>
  );
}
