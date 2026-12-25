"use client";

import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { LinkProvider } from "@astryxdesign/core/Link";
import arSA from "@astryxdesign/core/locales/ar-SA.generated.js";
import { Theme } from "@astryxdesign/core/theme";
import { useLocale } from "next-intl";
import { createContext, type ReactNode, use, useMemo, useState } from "react";
import { defaultThemeSlug, type ThemeSlug, themes } from "@/astryx-themes";
import { Link } from "@/i18n/navigation";
import { ACCENT_COOKIE, MODE_COOKIE, type Mode } from "./preferences";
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

interface ProvidersProps {
  children: ReactNode;
  initialMode: Mode;
  initialAccent: string | null;
}

export function Providers({ children, initialMode, initialAccent }: ProvidersProps) {
  const locale = useLocale();
  const [mode, setModeState] = useState(initialMode);
  const [slug, setSlug] = useState<ThemeSlug>(defaultThemeSlug);
  const [accent, setAccentState] = useState(initialAccent);
  const theme = useMemo(() => (accent === null ? themes[slug] : tenantTheme(accent)), [accent, slug]);

  const look: Look = {
    mode,
    slug,
    accent,
    setSlug,
    setMode: (next) => {
      setModeState(next);
      writeCookie(MODE_COOKIE, next === "system" ? null : next);
    },
    setAccent: (next) => {
      setAccentState(next);
      writeCookie(ACCENT_COOKIE, next);
    },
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
