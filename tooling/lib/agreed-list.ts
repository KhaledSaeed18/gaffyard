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
