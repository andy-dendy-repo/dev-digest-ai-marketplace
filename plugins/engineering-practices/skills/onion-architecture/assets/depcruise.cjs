/**
 * TEMPLATE: Onion Architecture import rules for dependency-cruiser.
 *
 * Copy this file into the backend package as `.dependency-cruiser.cjs`, edit every constant
 * marked ADAPT, then run from that package's root:
 *
 *   npx depcruise src --config .dependency-cruiser.cjs
 *
 * Paths are regular expressions matched against paths relative to the working directory.
 * A pattern that matches no file makes its rules pass silently: after adapting, add a
 * deliberate violation once and confirm that the check fails.
 *
 * Default layout assumed below:
 *   domain            src/contracts/**, src/modules/<m>/domain.ts
 *   application       every other file under src/modules/ (service, ports, helpers…)
 *   infrastructure    src/db/**, src/adapters/**, src/modules/<m>/repository.ts | repository/**
 *   presentation      src/modules/<m>/routes.ts, src/modules/index.ts
 *   composition root  src/container.ts, src/config.ts, src/app.ts, src/server.ts
 */

// ---------------------------------------------------------------------------
// ADAPT: paths
// ---------------------------------------------------------------------------

// ADAPT: folder that holds the feature modules. The module name must stay the first capture
// group in MODULE: the no-foreign-* rules refer to it as $1.
const MODULES = '^src/modules/';
const MODULE = '^src/modules/([^/]+)/';
const SAME_MODULE = '^src/modules/$1/';

// ADAPT: files that play each role.
const DOMAIN = '^src/(contracts/|modules/[^/]+/domain\\.ts$)';
const PRESENTATION = '^src/modules/(index\\.ts$|[^/]+/routes\\.ts$)';
const BARREL = '^src/modules/[^/]+/index\\.ts$';
const MODULE_INFRA = '^src/modules/[^/]+/(repository\\.ts$|repository/)';
const INFRA = '^src/(db|adapters)/';
const COMPOSITION_ROOT = '^src/(container|config|app|server)\\.ts$';

// ADAPT: optional pure engine package, e.g. '^packages/pricing-engine/src/'. Pass its folder
// to the depcruise command too. Leave null if the project has none.
const ENGINE = null;
// ADAPT: optional folder inside the engine that may import an SDK, e.g.
// '^packages/pricing-engine/src/llm/'. Leave null if there is none.
const ENGINE_ADAPTER = null;

// ADAPT: the tsconfig that defines this package's path aliases.
const TS_CONFIG = 'tsconfig.json';

// ---------------------------------------------------------------------------
// ADAPT: packages
// ---------------------------------------------------------------------------

// ADAPT: packages that are infrastructure. Only adapters, repositories, the database folder
// and the composition root may import them. Add every SDK the project uses.
const INFRA_PACKAGES =
  'node_modules/(drizzle-orm|postgres|pg|@prisma|kysely|typeorm|ioredis|redis|bullmq|stripe|@aws-sdk|nodemailer|octokit|@octokit|openai|@anthropic-ai|axios)/';

// ADAPT: the web framework.
const DELIVERY_PACKAGES = 'node_modules/(fastify|@fastify|fastify-[^/]+|express|hono|@nestjs)/';

// ADAPT: packages the domain may import.
const DOMAIN_PACKAGES = 'node_modules/zod/';

// ---------------------------------------------------------------------------
// Rules: usually no changes needed below this line
// ---------------------------------------------------------------------------

// Node builtins that do I/O. Pure ones (path, url, util, crypto, events) stay allowed.
// The check cannot see globals: `fetch(...)` and `process.env` still need review.
const IO_BUILTINS =
  '^(node:)?(fs|fs/promises|child_process|net|http|https|http2|dgram|dns|tls|os|readline|worker_threads|cluster)$';

const engineRules = ENGINE
  ? [
      {
        name: 'engine-is-pure',
        severity: 'error',
        comment:
          'The engine is pure: no Node I/O, no SDKs, no application code. Callers pass data in, ' +
          'and side effects go through an injected port.',
        from: { path: ENGINE, ...(ENGINE_ADAPTER ? { pathNot: ENGINE_ADAPTER } : {}) },
        to: {
          path: [IO_BUILTINS, INFRA_PACKAGES, DELIVERY_PACKAGES, INFRA, MODULES, COMPOSITION_ROOT],
        },
      },
    ]
  : [];

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'routes-no-infra',
      severity: 'error',
      comment:
        'Routes are presentation: parse input, call a use case, shape the response. ' +
        'Data access goes through a service and a repository port.',
      from: { path: PRESENTATION },
      to: { path: [INFRA, MODULE_INFRA, INFRA_PACKAGES, IO_BUILTINS] },
    },
    {
      name: 'core-no-infra',
      severity: 'error',
      comment:
        'Use cases depend on ports (interfaces), never on the database, adapters, repositories, ' +
        'SDKs, the web framework or Node I/O. The composition root injects the implementations.',
      from: { path: MODULES, pathNot: [PRESENTATION, BARREL, MODULE_INFRA, DOMAIN] },
      to: { path: [INFRA, MODULE_INFRA, INFRA_PACKAGES, DELIVERY_PACKAGES, IO_BUILTINS] },
    },
    {
      name: 'core-no-composition-root',
      severity: 'error',
      comment:
        'Services take the ports and values they need as constructor arguments. Importing the ' +
        'container turns it into a service locator and hides the real dependencies.',
      from: { path: MODULES, pathNot: [PRESENTATION, BARREL, MODULE_INFRA] },
      to: { path: COMPOSITION_ROOT },
    },
    {
      name: 'no-foreign-repository',
      severity: 'error',
      comment:
        "A module reaches another module's data through a port wired in the composition root, " +
        "not by importing that module's repository file.",
      from: { path: MODULE },
      to: { path: MODULE_INFRA, pathNot: SAME_MODULE },
    },
    {
      name: 'no-foreign-barrel',
      severity: 'error',
      comment:
        "A barrel can re-export its module's repository, which would slip past " +
        'no-foreign-repository. Import the specific file you need (types, constants, ports).',
      from: { path: MODULE },
      to: { path: BARREL, pathNot: SAME_MODULE },
    },
    {
      name: 'domain-is-pure',
      severity: 'error',
      comment: 'The domain centre imports only the schema library and other domain files.',
      from: { path: DOMAIN },
      to: { pathNot: [DOMAIN, DOMAIN_PACKAGES] },
    },
    ...engineRules,
    {
      name: 'resolvable',
      severity: 'error',
      comment:
        'Package rules match resolved node_modules/<pkg>/ paths. An unresolved import means ' +
        'dependencies are not installed, and the other rules are blind.',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'no-circular',
      severity: 'warn',
      comment: 'Cycles usually mean a dependency points outward somewhere.',
      from: { path: MODULES },
      to: { circular: true },
    },
  ],
  options: {
    // Keep package paths as node_modules/<pkg>/… instead of pnpm's versioned
    // .pnpm/<pkg>@<ver>/…, so a baseline file survives dependency bumps.
    preserveSymlinks: true,
    doNotFollow: { path: 'node_modules' },
    // Also see type-only imports: a leaked row type is a violation too.
    tsPreCompilationDeps: true,
    tsConfig: { fileName: TS_CONFIG },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
  },
};
