// expect: pure-package-tests-allowed-imports
import ts from 'typescript';
import { test } from 'vitest';

test(ts.version, () => {});
