import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

export const gaffyardTheme = defineTheme({
  name: "gaffyard",
  extends: neutralTheme,
  tokens: {
    "--color-accent": ["#b45309", "#f59e0b"],
    "--color-on-accent": ["#ffffff", "#1c1917"],
  },
  components: { button: { "variant:primary": { fontWeight: "var(--font-weight-bold)" } } },
});
