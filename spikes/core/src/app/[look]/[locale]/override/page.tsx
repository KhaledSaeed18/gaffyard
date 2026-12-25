"use client";

import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { VStack } from "@astryxdesign/core/Layout";
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { probeVars } from "@/shared/probe.stylex";

const styles = stylex.create({
  button: { borderRadius: 3, backgroundColor: "rgb(1, 2, 3)" },
  card: { backgroundColor: colorVars["--color-accent"], paddingInlineStart: 77, marginBlockStart: probeVars.gutter },
});

export default function OverridePage() {
  return (
    <VStack gap={4}>
      <Button label="default" variant="primary" data-testid="default" />
      <Button label="overridden" variant="primary" xstyle={styles.button} data-testid="overridden" />
      <Button label="destructive" variant="destructive" data-testid="destructive" />
      <Button label="destructive overridden" variant="destructive" xstyle={styles.button} data-testid="destructive-overridden" />
      <Card xstyle={styles.card} data-testid="card">
        card
      </Card>
    </VStack>
  );
}
