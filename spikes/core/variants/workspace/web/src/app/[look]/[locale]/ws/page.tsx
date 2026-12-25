"use client";

import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { VStack } from "@astryxdesign/core/Layout";
import { ProbeCard } from "@gaffyard/ui-probe/ProbeCard";
import { probe } from "@gaffyard/ui-probe/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ unset: { backgroundColor: null }, override: { borderRadius: 23 }, local: { marginBlockStart: probe.gutter } });

export default function WorkspacePage() {
  return (
    <VStack gap={4}>
      <Button label="unset" variant="primary" xstyle={styles.unset} data-testid="unset" />
      <ProbeCard />
      <ProbeCard xstyle={styles.override} />
      <Card xstyle={styles.local} data-testid="app-card">
        uses the package's tokens
      </Card>
    </VStack>
  );
}
