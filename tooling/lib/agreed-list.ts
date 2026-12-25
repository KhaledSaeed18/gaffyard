/** Compares settings with the list of what was agreed on, so that a change of one changes both. */
export function agreedListProblems(
  file: string,
  found: readonly string[],
  agreed: readonly string[],
  listedIn: string,
): string[] {
  return [
    ...found
      .filter((line) => !agreed.includes(line))
      .map((line) => `${file}: "${line}" is not in the agreed list in ${listedIn}`),
    ...agreed
      .filter((line) => !found.includes(line))
      .map((line) => `${file}: expected "${line}" (${listedIn})`),
  ];
}

/** One line for each setting, with the path to it. */
export function settingLines(value: unknown, path: readonly string[] = []): string[] {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([name, child]) => settingLines(child, [...path, name]));
  }
  return [`${path.join('.')}: ${Array.isArray(value) ? value.join(', ') : value}`];
}
