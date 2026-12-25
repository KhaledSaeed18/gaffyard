"use client";

import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import * as stylex from "@stylexjs/stylex";
import { type ComponentProps, useState } from "react";
import { probe } from "./tokens.stylex";

const styles = stylex.create({
  card: { paddingInlineStart: probe.gutter, borderRadius: 5 },
  button: { backgroundColor: probe.ink },
});

/** `xstyle` comes last, so the app can still override the package. */
export function ProbeCard({ xstyle }: { xstyle?: ComponentProps<typeof Card>["xstyle"] }) {
  const [count, setCount] = useState(0);
  return (
    <Card xstyle={[styles.card, xstyle]} data-testid="ws-card">
      <Button label={`count ${count}`} variant="primary" xstyle={styles.button} onClick={() => setCount(count + 1)} data-testid="ws-button" />
    </Card>
  );
}
