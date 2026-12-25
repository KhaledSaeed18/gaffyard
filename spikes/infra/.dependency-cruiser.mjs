const WEB = '^apps/web/src';

/** @type {import('dependency-cruiser').IConfiguration} */
export default {
  forbidden: [
    {
      name: 'no-circular',
      comment: 'Rule A9: no circular dependencies.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      comment: 'An import that does not resolve would escape every other rule.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'features-not-to-app',
      comment: 'Rule A1: app -> features -> shared -> packages.',
      severity: 'error',
      from: { path: `${WEB}/features/` },
      to: { path: `${WEB}/app/` },
    },
    {
      name: 'shared-not-to-features-or-app',
      comment: 'Rule A1. shared/compositions may import features (rule A3).',
      severity: 'error',
      from: { path: `${WEB}/shared/`, pathNot: `${WEB}/shared/compositions/` },
      to: { path: `${WEB}/(features|app)/` },
    },
    {
      name: 'features-not-to-compositions',
      comment: 'Rule A1: a composition sits above features.',
      severity: 'error',
      from: { path: `${WEB}/features/` },
      to: { path: `${WEB}/shared/compositions/` },
    },
    {
      name: 'packages-not-to-apps',
      comment: 'Rule A1: a workspace package never imports an app.',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^apps/' },
    },
    {
      name: 'feature-only-through-index',
      comment: 'Rule A2: a feature is imported only through its index.ts.',
      severity: 'error',
      from: { path: `${WEB}/`, pathNot: `${WEB}/features/` },
      to: { path: `${WEB}/features/[^/]+/`, pathNot: `${WEB}/features/[^/]+/index\\.ts$` },
    },
    {
      name: 'feature-not-to-other-feature',
      comment: 'Rule A3: a feature never imports another feature, not even its index.ts.',
      severity: 'error',
      from: { path: `${WEB}/features/([^/]+)/` },
      to: { path: `${WEB}/features/`, pathNot: `${WEB}/features/$1/` },
    },
    {
      name: 'pure-packages-allowed-imports',
      comment:
        'Rule A4: domain and contracts import only zod and each other. An allowlist, so a new package is a decision.',
      severity: 'error',
      from: { path: '^packages/(domain|contracts)/src/', pathNot: '\\.test\\.ts$' },
      to: { pathNot: ['^packages/(domain|contracts)/', 'node_modules/zod/'] },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(\\.next|coverage|public)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'apps/web/tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'browser', 'node', 'default', 'types'],
    },
  },
};
