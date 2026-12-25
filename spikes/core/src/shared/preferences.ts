/** Names and parsing for the look-and-feel cookies, shared by server and client. */
export const MODE_COOKIE = "gy-mode";
export const ACCENT_COOKIE = "gy-accent";

export const modes = ["light", "dark", "system"] as const;
export type Mode = (typeof modes)[number];

export function parseMode(value: string | undefined): Mode {
  return modes.find((mode) => mode === value) ?? "system";
}

/** Only a full hex colour may reach generated CSS. */
export function parseAccent(value: string | undefined): string | null {
  return value !== undefined && /^#[0-9a-f]{6}$/i.test(value) ? value : null;
}

export interface Look {
  mode: Mode;
  accent: string | null;
}

/** Internal path segment for a look: "dark", or "dark-5b3cc4" with a tenant accent. Users never see it. */
export function encodeLook({ mode, accent }: Look): string {
  return accent === null ? mode : `${mode}-${accent.slice(1).toLowerCase()}`;
}

export function decodeLook(segment: string): Look | null {
  const [mode, hex, ...rest] = segment.split("-");
  const accent = hex === undefined ? null : parseAccent(`#${hex}`);
  if (rest.length > 0 || parseMode(mode) !== mode || (hex !== undefined && accent === null)) return null;
  return { mode, accent };
}
