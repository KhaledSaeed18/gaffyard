"use client";

import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { LinkProvider } from "@astryxdesign/core/Link";
import arSA from "@astryxdesign/core/locales/ar-SA.generated.js";
import { Theme } from "@astryxdesign/core/theme";
import { useLocale } from "next-intl";
import { createContext, type ReactNode, use, useLayoutEffect, useMemo, useState } from "react";
import { defaultThemeSlug, type ThemeSlug, themes } from "@/astryx-themes";
import { Link } from "@/i18n/navigation";
import { MODE_COOKIE, type Mode, parseMode } from "./preferences";
import { tenantTheme } from "./tenant-theme";

interface Look {
  mode: Mode;
  slug: ThemeSlug;
  accent: string | null;
  setMode: (mode: Mode) => void;
  setSlug: (slug: ThemeSlug) => void;
  setAccent: (accent: string | null) => void;
}

const LookContext = createContext<Look | null>(null);

export function useLook() {
  const look = use(LookContext);
  if (look === null) throw new Error("useLook must be used inside Providers");
  return look;
}

function writeCookie(name: string, value: string | null) {
  // biome-ignore lint/suspicious/noDocumentCookie: spike; Cookie Store API is not in every target browser
  document.cookie = `${name}=${value ?? ""}; path=/; samesite=lax; max-age=${value === null ? 0 : 31536000}`;
}

function readModeCookie(): Mode {
  return parseMode(document.cookie.match(/(?:^|; )gy-mode=([a-z]+)/)?.[1]);
}

interface ProvidersProps {
  children: ReactNode;
  tenantAccent: string | null;
}

export function Providers({ children, tenantAccent }: ProvidersProps) {
  const locale = useLocale();
  // The static HTML is always "system"; hydration must start from the same value.
  const [mode, setModeState] = useState<Mode>("system");
  const [slug, setSlug] = useState<ThemeSlug>(defaultThemeSlug);
  const [accent, setAccent] = useState(tenantAccent);
  // Theme's own layout effect has just removed data-theme for "system". Correcting the mode in the parent's layout
  // effect re-renders synchronously, before the browser paints, so no frame is drawn without the attribute.
  useLayoutEffect(() => setModeState(readModeCookie()), []);
  const theme = useMemo(() => {
    if (accent === null) return themes[slug];
    // The server stylesheet already carries this theme: a built theme injects nothing in the browser.
    if (accent === tenantAccent) return { ...themes.gaffyard, name: `tenant-${accent.slice(1).toLowerCase()}` };
    return tenantTheme(accent);
  }, [accent, slug, tenantAccent]);

  const look: Look = {
    mode,
    slug,
    accent,
    setSlug,
    setMode: (next) => {
      setModeState(next);
      writeCookie(MODE_COOKIE, next === "system" ? null : next);
    },
    setAccent,
  };

  return (
    // The shipped Arabic catalog is "ar-SA"; it is registered under our "ar" locale key.
    <InternationalizationProvider locale={locale} messages={{ ar: arSA }}>
      <Theme theme={theme} mode={mode}>
        <LinkProvider component={Link}>
          <LookContext value={look}>{children}</LookContext>
        </LinkProvider>
      </Theme>
    </InternationalizationProvider>
  );
}
