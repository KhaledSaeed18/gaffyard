import { getLocaleDirection } from "@astryxdesign/core/i18n";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { notFound } from "next/navigation";
import { locale, look as lookParam } from "next/root-params";
import { routing } from "@/i18n/routing";
import { decodeLook, modes } from "@/shared/preferences";
import { Providers } from "@/shared/providers";
import "../../globals.css";

export const metadata: Metadata = { title: "Gaffyard core spike" };

/** Prerenders the plain modes; looks with a tenant accent are rendered on first request, then cached. */
export function generateStaticParams() {
  return modes.flatMap((look) => routing.locales.map((value) => ({ look, locale: value })));
}

export default async function RootLayout({ children }: LayoutProps<"/[look]/[locale]">) {
  const lang = await locale();
  const look = decodeLook(await lookParam());
  if (look === null) notFound();

  return (
    <html lang={lang} dir={getLocaleDirection(lang)} data-theme={look.mode === "system" ? undefined : look.mode}>
      <body>
        {look.accent !== null && (
          <link rel="stylesheet" href={`/api/tenant-theme/${look.accent.slice(1)}`} precedence="tenant" />
        )}
        <NextIntlClientProvider>
          <Providers initialMode={look.mode} initialAccent={look.accent}>
            {children}
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
