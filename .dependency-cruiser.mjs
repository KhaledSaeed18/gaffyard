const web = '^apps/web/src';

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
      name: 'no-unresolvable',
      comment: 'An import that does not resolve would escape every other rule.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'features-not-to-app',
      comment: 'Rule A1: app -> features -> shared -> packages.',
      severity: 'error',
      from: { path: `${web}/features/` },
      to: { path: `${web}/app/` },
    },
    {
      name: 'shared-not-to-features-or-app',
      comment: 'Rule A1. Only shared/compositions may import features (rule A3).',
      severity: 'error',
      from: { path: `${web}/shared/`, pathNot: `${web}/shared/compositions/` },
      to: { path: `${web}/(features|app)/` },
    },
    {
      name: 'compositions-only-from-app',
      comment: 'Rule A1: a composition sits above features, so only app may import it.',
      severity: 'error',
      from: { path: `${web}/`, pathNot: `${web}/(app|shared/compositions)/` },
      to: { path: `${web}/shared/compositions/` },
    },
    {
      name: 'compositions-not-to-app',
      comment: 'Rule A1.',
      severity: 'error',
      from: { path: `${web}/shared/compositions/` },
      to: { path: `${web}/app/` },
    },
    {
      name: 'src-root-is-not-a-layer',
      comment:
        'Rule A1: a file outside app, features and shared could otherwise connect any two of them, wherever it is in the repository.',
      severity: 'error',
      from: { pathNot: `${web}/(app|features|shared)/` },
      to: { path: `${web}/(app|features)/` },
    },
    {
      name: 'known-layers-only',
      comment:
        'Rule A1: the layers import each other, workspace packages, npm packages and the listed root files of src, and no other file of the repository. A new root file is a decision.',
      severity: 'error',
      from: { path: `${web}/(app|features|shared)/` },
      to: {
        // Node.js built-ins have no file extension.
        path: '\\.\\w+$',
        pathNot: [
          `${web}/((app|features|shared)/|(env|env\\.server)\\.ts$)`,
          `${web}/themes/gaffyard/gaffyard\\.js$`,
          '^packages/',
          '(^|/)node_modules/',
        ],
      },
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
      from: { path: `${web}/`, pathNot: `${web}/features/` },
      to: { path: `${web}/features/[^/]+/`, pathNot: `${web}/features/[^/]+/index\\.ts$` },
    },
    {
      name: 'feature-not-to-other-feature',
      comment: 'Rule A3: a feature never imports another feature, not even its index.ts.',
      severity: 'error',
      from: { path: `${web}/features/([^/]+)/` },
      to: { path: `${web}/features/`, pathNot: `${web}/features/$1/` },
    },
    {
      name: 'api-client-only-from-api',
      comment:
        'Rule D2: only features/*/api and shared/api use the API client. Checked here and not in Biome, because a relative import gets around a lint pattern (DEC-24).',
      severity: 'error',
      from: { path: `${web}/`, pathNot: `${web}/(features/[^/]+|shared)/api/` },
      to: { path: `${web}/shared/api/api-client(\\.ts$|/)` },
    },
    {
      name: 'mock-host-only-from-shared-api',
      comment:
        'Only the API client, its provider and the pages know that the API is a mock (DEC-43). A feature that imported it would have to change when the server comes.',
      severity: 'error',
      from: {
        path: `${web}/`,
        pathNot: [`${web}/(?:shared/api|shared/testing|app)/`, '\\.test\\.tsx?$'],
      },
      to: { path: `${web}/shared/api/mock/` },
    },
    {
      name: 'mock-api-only-from-its-hosts',
      comment:
        'The hosts of the mock API, the tests, and four files of the server: the two that need the demo tenants, the one with the demo users (DEC-59) and the route below /api. Anything else would ship the seed or the store, and would have to change when the server comes (DEC-43).',
      severity: 'error',
      from: {
        path: '^(apps|packages)/',
        pathNot: [
          '^packages/mock-api/',
          `${web}/shared/api/mock/`,
          `${web}/shared/auth/mock/demo-users\\.server\\.ts$`,
          `${web}/env\\.schema\\.ts$`,
          `${web}/shared/tenant/tenants\\.server\\.ts$`,
          `${web}/app/api/\\[\\[\\.\\.\\.path\\]\\]/route\\.ts$`,
          `${web}/shared/testing/`,
          '^apps/web/e2e/',
          '\\.test\\.tsx?$',
        ],
      },
      to: { path: '^packages/mock-api/' },
    },
    {
      name: 'demo-session-only-from-auth',
      comment:
        'Only the sign-in service, the hosts of the mock API and the page for signing in know that the session is a mock (DEC-59). Anything else would have to change when the real service comes.',
      severity: 'error',
      from: {
        path: `${web}/`,
        pathNot: [
          `${web}/shared/(?:auth|api/mock|testing)/`,
          `${web}/app/\\[tenant\\]/\\[locale\\]/\\(auth\\)/sign-in/page\\.tsx?$`,
          '\\.test\\.tsx?$',
        ],
      },
      to: { path: `${web}/shared/auth/mock/` },
    },
    {
      name: 'contracts-allowed-imports',
      comment: 'Rule A4. A list of what is allowed, so that every new package is a decision.',
      severity: 'error',
      from: { path: '^packages/contracts/src/', pathNot: '\\.test\\.ts$' },
      to: { pathNot: ['^packages/contracts/src/', 'node_modules/zod/'] },
    },
    {
      name: 'domain-allowed-imports',
      comment: 'Rule A4: domain builds on contracts and nothing else.',
      severity: 'error',
      from: { path: '^packages/domain/src/', pathNot: '\\.test\\.ts$' },
      to: { pathNot: '^packages/(domain|contracts)/src/' },
    },
    {
      name: 'pure-package-tests-allowed-imports',
      comment: 'Rule A4: their tests may also use Vitest.',
      severity: 'error',
      from: { path: '^packages/(domain|contracts)/src/.*\\.test\\.ts$' },
      to: { pathNot: ['^packages/(domain|contracts)/src/', 'node_modules/(zod|vitest)/'] },
    },
    {
      name: 'mock-api-allowed-imports',
      comment:
        'The server loads the mock API too, so it has no React, Next.js or browser package. A list of what is allowed, as for contracts and domain (rule A4).',
      severity: 'error',
      from: { path: '^packages/mock-api/src/', pathNot: '\\.test\\.ts$' },
      to: { pathNot: ['^packages/(mock-api|domain|contracts)/src/', 'node_modules/zod/'] },
    },
    {
      name: 'mock-api-tests-allowed-imports',
      comment: 'Its tests may also use Vitest.',
      severity: 'error',
      from: { path: '^packages/mock-api/src/.*\\.test\\.ts$' },
      to: { pathNot: ['^packages/(mock-api|domain|contracts)/src/', 'node_modules/(zod|vitest)/'] },
    },
    {
      name: 'tenant-records-only-on-server',
      comment:
        'The records of all tenants must not reach a browser (DEC-36). tenants.server.ts is guarded by server-only; next.config.ts, which cannot load it, reads env.schema.ts. Modules of mock-api are not exempt, because a browser may load them: one that only a server loads is added here by name.',
      severity: 'error',
      from: {
        path: '^(apps|packages)/',
        pathNot: [
          `${web}/shared/tenant/tenants\\.server\\.ts$`,
          `${web}/env\\.schema\\.ts$`,
          '^apps/web/e2e/',
          '\\.test\\.ts$',
        ],
      },
      to: { path: '^packages/mock-api/src/tenants\\.ts$' },
    },
    {
      name: 'demo-users-only-on-server',
      comment:
        'The module has the demo users of all tenants (DEC-59). demo-users.server.ts is guarded by server-only, and a browser gets the users of its tenant as data from the page.',
      severity: 'error',
      from: {
        path: '^(apps|packages)/',
        pathNot: [
          `${web}/shared/auth/mock/demo-users\\.server\\.ts$`,
          '^apps/web/e2e/',
          '\\.test\\.ts$',
        ],
      },
      to: { path: '^packages/mock-api/src/demo-users\\.ts$' },
    },
    {
      name: 'preset-themes-only-on-server',
      comment: 'Client code that imported the presets would load every theme (DEC-36).',
      severity: 'error',
      from: {
        path: `${web}/`,
        pathNot: [`${web}/shared/tenant/tenant-theme\\.ts$`, '\\.test\\.ts$'],
      },
      to: { path: `${web}/shared/theme/preset-themes\\.ts$` },
    },
    {
      name: 'message-catalogues-only-on-server',
      comment:
        'Client code gets its texts as props. A catalogue would send all of them (DEC-39). The few texts of global-error.tsx are the exception, because no server can hand them over (DEC-55).',
      severity: 'error',
      from: {
        path: `${web}/`,
        pathNot: [`${web}/shared/i18n/(?:intl-config\\.ts$|messages/)`, '\\.test\\.ts$'],
      },
      to: {
        path: `${web}/shared/i18n/messages/`,
        pathNot: `${web}/shared/i18n/messages/global-error\\.ts$`,
      },
    },
    {
      name: 'global-error-texts-in-one-page',
      comment:
        'These are the texts of app/global-error.tsx in every language. Any other client code gets its texts as props (DEC-39, DEC-55).',
      severity: 'error',
      from: { path: `${web}/`, pathNot: `${web}/app/global-error\\.tsx$` },
      to: { path: `${web}/shared/i18n/messages/global-error\\.ts$` },
    },
    {
      name: 'testing-only-from-tests',
      comment: 'The helpers of the component tests may use development packages, so no page may.',
      severity: 'error',
      from: { path: `${web}/`, pathNot: [`${web}/shared/testing/`, '\\.test\\.tsx?$'] },
      to: { path: `${web}/shared/testing/` },
    },
    {
      name: 'no-dev-dependencies-in-source',
      comment: 'Shipped code must not need a package that is only installed for development.',
      severity: 'error',
      from: {
        path: ['^apps/web/src/', '^packages/[^/]+/src/'],
        pathNot: ['\\.(test|doc)\\.(ts|tsx|mjs)$', `${web}/shared/testing/`],
      },
      to: {
        dependencyTypes: ['npm-dev'],
        dependencyTypesNot: ['npm', 'npm-peer', 'type-only'],
      },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(\\.next|coverage|test-results)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'apps/web/tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'browser', 'node', 'default', 'types'],
    },
  },
};
