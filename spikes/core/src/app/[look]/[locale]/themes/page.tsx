"use client";

import { Button } from "@astryxdesign/core/Button";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { type ThemeSlug, themes } from "@/astryx-themes";
import { modes } from "@/shared/preferences";
import { useLook } from "@/shared/providers";

export default function ThemesPage() {
  const look = useLook();
  return (
    <VStack gap={4}>
      <Text data-testid="state">{`${look.mode}/${look.slug}/${look.accent ?? "none"}`}</Text>
      <Button label="primary" variant="primary" data-testid="primary" />
      <HStack gap={2}>
        {modes.map((mode) => (
          <Button key={mode} label={`mode ${mode}`} onClick={() => look.setMode(mode)} />
        ))}
      </HStack>
      <HStack gap={2}>
        {(Object.keys(themes) as ThemeSlug[]).map((slug) => (
          <Button key={slug} label={`theme ${slug}`} onClick={() => look.setSlug(slug)} />
        ))}
      </HStack>
      <HStack gap={2}>
        <Button label="accent violet" onClick={() => look.setAccent("#5b3cc4")} />
        <Button label="accent green" onClick={() => look.setAccent("#0f766e")} />
        <Button label="accent none" onClick={() => look.setAccent(null)} />
      </HStack>
    </VStack>
  );
}
