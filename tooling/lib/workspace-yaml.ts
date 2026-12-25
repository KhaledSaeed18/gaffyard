/** One top-level key of `pnpm-workspace.yaml` with what is indented below it. */
export interface Section {
  /** What stands on the line of the key itself. */
  readonly value: string;
  readonly entries: readonly { readonly name: string; readonly value: string }[];
  readonly items: readonly string[];
}

/**
 * Reads the plain form in which people and pnpm write the file: one key, entry or list item per line.
 * Any other YAML, such as a quoted top-level key, an anchor or a value over several lines, is a
 * problem, so that a setting cannot hide from the checks behind syntax they do not know.
 */
export function parseWorkspaceYaml(yaml: string): {
  sections: Map<string, Section>;
  problems: string[];
} {
  const sections = new Map<string, Section>();
  const problems: string[] = [];
  let current:
    | { value: string; entries: Section['entries'][number][]; items: string[] }
    | undefined;
  for (const [index, line] of yaml.split('\n').entries()) {
    const text = line.replace(/(?:^|\s)#.*$/, '').trimEnd();
    const [, key, value = ''] = /^([A-Za-z]+):(?:\s+(.*))?$/.exec(text) ?? [];
    const [, item] = /^\s*-\s+(.+)$/.exec(text) ?? [];
    const [, name, entryValue = ''] =
      /^\s+('[^']+'|"[^"]+"|[^\s'"#&*?{[-][^:]*):(?:\s+(.*))?$/.exec(text) ?? [];
    if (key !== undefined && !sections.has(key)) {
      current = { value: unquote(value), entries: [], items: [] };
      sections.set(key, current);
    } else if (current && item !== undefined) {
      current.items.push(unquote(item));
    } else if (current && name !== undefined) {
      current.entries.push({ name: unquote(name), value: unquote(entryValue) });
    } else if (text !== '') {
      problems.push(`line ${index + 1} is not in the form this check can read: ${text.trim()}`);
    }
  }
  return { sections, problems };
}

function unquote(text: string): string {
  return text.trim().replace(/^(['"])(.*)\1$/, '$2');
}
