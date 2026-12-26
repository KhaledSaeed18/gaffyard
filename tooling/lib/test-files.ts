const testFile = /[._-](?:test|spec)s?\.[cm]?[jt]sx?$/i;
const fixtures = /^tooling\/(?:lint|boundary)-fixtures\//;

/** What the Vitest projects and Playwright collect. A test anywhere else would never run. */
const collected: readonly RegExp[] = [
  /^apps\/web\/e2e\/.*\.spec\.ts$/,
  /^apps\/web\/src\/.*\.test\.tsx?$/,
  /^packages\/(?:contracts|domain|mock-api)\/src\/.*\.test\.ts$/,
  /^packages\/ui\/(?:src|test)\/.*\.test\.tsx$/,
  /^tooling\/(?:lib\/)?[^/]+\.test\.ts$/,
];

export function testFileProblems(files: readonly string[]): string[] {
  return files
    .filter((file) => testFile.test(file) && !fixtures.test(file))
    .filter((file) => !collected.some((pattern) => pattern.test(file)))
    .map((file) => `${file}: no test runner collects a file with this name in this place`);
}
