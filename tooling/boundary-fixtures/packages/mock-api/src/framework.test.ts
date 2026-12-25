// expect: mock-api-tests-allowed-imports
import ts from 'typescript';
import { test } from 'vitest';
import { tenants } from './tenants.ts';

test(`${ts.version} ${tenants}`, () => {});
