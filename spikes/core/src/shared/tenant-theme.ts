import { themePalette } from "@astryxdesign/core/palette";
import { defineTheme } from "@astryxdesign/core/theme";
import { gaffyardTheme } from "@/themes/gaffyard/gaffyard.js";

/** Brand theme recoloured from one tenant seed. Pure, so server and client produce the same theme. */
export function tenantTheme(accent: string) {
  return defineTheme({
    name: `tenant-${accent.slice(1).toLowerCase()}`,
    extends: gaffyardTheme,
    palette: themePalette({ accent, recipe: "astryx-oklch-v2" }),
  });
}
