import { getLocaleDirection } from "@astryxdesign/core/i18n";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { notFound } from "next/navigation";
import { locale, tenant as tenantParam } from "next/root-params";
import { routing } from "@/i18n/routing";
import { InlineScript } from "@/shared/inline-script";
import { modeScript } from "@/shared/mode-script";
import { Providers } from "@/shared/providers";
import { tenantThemeFile } from "@/shared/tenant-css";
import { builtTenants, findTenant } from "@/shared/tenants";
import "../../globals.css";

export const metadata: Metadata = { title: "Gaffyard core spike (tenant by host)" };

export function generateStaticParams() {
  return builtTenants.flatMap((tenant) => routing.locales.map((value) => ({ tenant, locale: value })));
}

export default async function RootLayout({ children }: LayoutProps<"/[tenant]/[locale]">) {
  const lang = await locale();
  const tenant = findTenant(await tenantParam());
  if (tenant === null) notFound();
  return (
    // The script may add data-theme before hydration; this covers <html>'s own attributes only, not its children.
    <html lang={lang} dir={getLocaleDirection(lang)} suppressHydrationWarning>
      <head>
        <InlineScript html={modeScript} />
        {tenant.accent !== null && (
          <link rel="stylesheet" href={`/api/tenant-theme/${tenantThemeFile(tenant.accent)}`} precedence="tenant" />
        )}
      </head>
      <body>
        <NextIntlClientProvider>
          <Providers tenantAccent={tenant.accent}>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
