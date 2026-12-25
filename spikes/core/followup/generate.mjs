// node generate.mjs <appDir> <count> — N client components (every third uses stylex.create) behind one route, for build timing.
import { mkdirSync, writeFileSync } from "node:fs";
const [dir, count] = [process.argv[2], Number(process.argv[3])];
const out = `${dir}/src/generated`;
mkdirSync(out, { recursive: true });
for (let i = 0; i < count; i++) {
  const sx = i % 3 === 0;
  writeFileSync(`${out}/C${i}.tsx`, `"use client";
import { Button } from "@astryxdesign/core/Button";
import { VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
${sx ? 'import * as stylex from "@stylexjs/stylex";\n' : ""}import { useMemo, useState } from "react";
${sx ? `const styles = stylex.create({ root: { padding: ${i}, borderWidth: ${i % 7}, ":hover": { opacity: 0.${i % 10} } } });\n` : ""}
interface Item { id: string; label: string; amount: number }
export function C${i}({ items = [], title = "c${i}" }: { items?: Item[]; title?: string }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const visible = useMemo(() => items.filter((item) => item.label.includes(filter)), [items, filter]);
  const total = visible.reduce((sum, item) => sum + item.amount * ${i + 1}, 0);
  function toggle() { setOpen((value) => !value); setFilter(open ? "" : "a"); }
  return (
    <VStack gap={2}${sx ? " xstyle={styles.root}" : ""}>
      <Text>{title} {total}</Text>
      <Button label={open ? "Close" : "Open"} onClick={toggle} />
      {visible.map((item) => <Text key={item.id}>{item.label}: {item.amount}</Text>)}
    </VStack>
  );
}
`);
}
const page = `${dir}/src/app/[look]/[locale]/generated`;
mkdirSync(page, { recursive: true });
writeFileSync(`${page}/page.tsx`, `${Array.from({ length: count }, (_, i) => `import { C${i} } from "@/generated/C${i}";`).join("\n")}
export default function Page() { return <>${Array.from({ length: count }, (_, i) => `<C${i} />`).join("")}</>; }
`);
