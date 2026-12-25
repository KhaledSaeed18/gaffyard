"use client";

import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { VStack } from "@astryxdesign/core/Layout";
import { Table, type TableColumn, useTableSortable, useTableSortableState } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

interface Asset extends Record<string, unknown> {
  id: string;
  name: string;
  rate: number;
}

const assets: Asset[] = [
  { id: "a1", name: "Fresnel 650", rate: 25 },
  { id: "a2", name: "C-stand", rate: 5 },
  { id: "a3", name: "Alexa Mini", rate: 450 },
];

const columns: TableColumn<Asset>[] = [
  { key: "name", header: "Name", sortable: true },
  { key: "rate", header: "Rate", sortable: true },
];

const styles = stylex.create({ probe: { outlineStyle: "solid", outlineWidth: 7 } });

export default function Playground() {
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const { sortedData, sortConfig } = useTableSortableState<Asset>({ data: assets });
  const sort = useTableSortable<Asset>(sortConfig);

  return (
    <VStack gap={4}>
      <TextInput label="Name" value={name} onChange={setName} />
      <Text data-testid="echo">Hello {name}</Text>
      <Button label="Open dialog" onClick={() => setIsOpen(true)} xstyle={styles.probe} data-testid="open" />
      <Dialog isOpen={isOpen} onOpenChange={setIsOpen}>
        <DialogHeader title="Spike dialog" onOpenChange={setIsOpen} />
        <Text>Dialog body</Text>
      </Dialog>
      <Table data={sortedData} columns={columns} idKey="id" plugins={{ sort }} />
    </VStack>
  );
}
