import { getLocaleDirection } from "@astryxdesign/core/i18n";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { cookies } from "next/headers";
import { locale } from "next/root-params";
import { routing } from "@/i18n/routing";
import { ACCENT_COOKIE, MODE_COOKIE, parseAccent, parseMode } from "@/shared/preferences";
import { Providers } from "@/shared/providers";
import "../globals.css";

export const metadata: Metadata = { title: "Gaffyard core spike" };

// The root element depends on a cookie, so this layout cannot have a static shell.
export const instant = false;

export function generateStaticParams() {
  return routing.locales.map((value) => ({ locale: value }));
}

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const lang = await locale();
  const jar = await cookies();
  const mode = parseMode(jar.get(MODE_COOKIE)?.value);
  const accent = parseAccent(jar.get(ACCENT_COOKIE)?.value);

  return (
    <html lang={lang} dir={getLocaleDirection(lang)} data-theme={mode === "system" ? undefined : mode}>
      <body>
        {accent !== null && (
          <link rel="stylesheet" href={`/api/tenant-theme/${accent.slice(1).toLowerCase()}`} precedence="tenant" />
        )}
        <NextIntlClientProvider>
          <Providers initialMode={mode} initialAccent={accent}>
            {children}
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
