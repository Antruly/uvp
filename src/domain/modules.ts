import type { UvpFeature } from "./features.js";

/**
 * The application-module vocabulary.
 *
 * A module is a piece of a generated *service* — a health route, a bounded echo
 * log, a WebSocket echo endpoint, a static test console — and it is a different
 * thing from a `UvpFeature`. A feature is a libuvcpp build switch: code that the
 * library either has or does not have, reported by `uvp doctor` and guarded in
 * the generated source. A module is uvp's own composition unit: generated C++
 * that uvp writes, assembled into a project at `uvp init` time. One can require
 * the other — `websocket-echo` is written against libuvcpp's `websocket` module
 * — but they are not interchangeable, and the reason this file exists is to keep
 * the two vocabularies from being mistaken for each other.
 *
 * The set is closed on purpose. `uvp init --modules` is a request to compose
 * known pieces, not a plugin system: an unknown name is refused rather than
 * ignored, because a project whose manifest listed a module with no code behind
 * it would be a claim the source does not support.
 */
export const UVP_MODULES = [
  "health",
  "echo-log",
  "evidence-log",
  "websocket-echo",
  "static-console",
  "redis-cache",
  "http-fetch",
  "ws-probe",
  "socks5-proxy",
  "tcp-echo",
  "udp-echo",
  "http-proxy",
  "orm-crud",
] as const;

export type UvpModule = (typeof UVP_MODULES)[number];

/**
 * Where a module's source is installed in the program, relative to the
 * template's own registrations.
 *
 * The order is a correctness property, not a preference. The evidence log
 * installs middleware that observes every request, so it must be in the chain
 * before any route answers. The static console registers a document root, which
 * `serve_static` treats as a fallback for everything it sees, so it must come
 * after the exact routes it should not shadow. Ordinary route modules sit
 * between the two.
 */
export type UvpModulePhase = "before-routes" | "routes" | "after-routes";

/**
 * How a module is generated as its own translation unit.
 *
 * `defaultPath` is where a split workspace puts the module unless the caller
 * overrides it. `install` is the function `main.cpp` calls, and it is part of
 * the generated header's contract. The header path is derived from the source
 * path (`moduleHeaderPath`) rather than stored, so the two can never name
 * different files.
 */
export interface UvpModuleSource {
  readonly defaultPath: string;
  readonly install: string;
  readonly phase: UvpModulePhase;
}

export interface UvpModuleDefinition {
  /** What a caller gets, in the words `uvp init --modules` would use. */
  readonly description: string;
  /**
   * Libuvcpp features whose headers and symbols this module's source uses.
   *
   * A module whose feature is absent is refused at `uvp init`, before any file
   * is written: the generated project would fail to compile, or compile against
   * a module that is stubbed out, and neither is a useful first result.
   */
  readonly requiresFeatures: readonly UvpFeature[];
  /** Other modules whose generated code this one calls into. */
  readonly requiresModules: readonly UvpModule[];
  /**
   * The routes it registers, as `METHOD /path`, in registration order.
   *
   * `WS` marks a WebSocket endpoint. Exact-path routes are what conflicts are
   * decided on: `GET /healthz` and `GET /healthz/` are different registrations,
   * so a prefix that merely overlaps is not a conflict. A static subtree is
   * listed the same way — its prefix and `/*path`, each for `GET` and `HEAD` —
   * because those are the registrations it actually adds.
   */
  readonly routes: readonly string[];
  /** Files it adds to the workspace, beside the generated source and manifest. */
  readonly assets: readonly string[];
  /**
   * Where the module's own source goes, or `undefined` for an asset-only module.
   *
   * Every built-in module is code plus, for `static-console`, an asset; the
   * field is optional because the vocabulary may grow a module that is only a
   * file one day, and a split workspace must be able to say "there is nothing
   * to compile here" rather than inventing an empty source.
   */
  readonly source: UvpModuleSource | undefined;
}

export const UVP_MODULE_DEFINITIONS: Readonly<Record<UvpModule, UvpModuleDefinition>> = {
  health: {
    description: "a GET /healthz route that answers {status:ok}",
    requiresFeatures: [],
    requiresModules: [],
    routes: ["GET /healthz"],
    assets: [],
    source: {
      defaultPath: "src/modules/health.cpp",
      install: "uvp_install_health",
      phase: "routes",
    },
  },
  "echo-log": {
    description:
      "a bounded in-memory log of received messages and a GET /api/echo-log route that reports it",
    requiresFeatures: [],
    requiresModules: [],
    routes: ["GET /api/echo-log"],
    assets: [],
    source: {
      defaultPath: "src/modules/echo_log.cpp",
      install: "uvp_install_echo_log",
      phase: "routes",
    },
  },
  "evidence-log": {
    description:
      "a bounded in-memory log of HTTP request events and of messages the websocket-echo route receives, with a GET /api/events route that reports its schema, counters, window, and payload policy",
    requiresFeatures: [],
    requiresModules: [],
    routes: ["GET /api/events"],
    assets: [],
    source: {
      defaultPath: "src/modules/evidence_log.cpp",
      install: "uvp_install_evidence_log",
      phase: "before-routes",
    },
  },
  "websocket-echo": {
    description:
      "a WS /ws endpoint that echoes text and binary frames and reports ping/close on stdout",
    requiresFeatures: ["websocket"],
    requiresModules: [],
    routes: ["WS /ws"],
    assets: [],
    source: {
      defaultPath: "src/modules/websocket_echo.cpp",
      install: "uvp_install_websocket_echo",
      phase: "routes",
    },
  },
  "static-console": {
    description: "a public/index.html console that drives the echo and log routes, served from /",
    requiresFeatures: [],
    // The page has a Connect button (WS /ws) and a Load log button
    // (GET /api/echo-log); serving it without those routes would ship a page
    // whose controls answer 404 or never open.
    requiresModules: ["websocket-echo", "echo-log"],
    routes: ["GET /", "HEAD /", "GET /*path", "HEAD /*path"],
    assets: ["public/index.html"],
    source: {
      defaultPath: "src/modules/static_console.cpp",
      install: "uvp_install_static_console",
      phase: "after-routes",
    },
  },
  "redis-cache": {
    description: "a Redis-backed GET/POST /cache/:key route (requires --features redis)",
    requiresFeatures: ["redis"],
    requiresModules: [],
    routes: ["GET /cache/:key", "POST /cache/:key"],
    assets: [],
    source: {
      defaultPath: "src/modules/redis_cache.cpp",
      install: "uvp_install_redis_cache",
      phase: "routes",
    },
  },
  "http-fetch": {
    description:
      "a GET /fetch route that performs one outbound HTTP/1.1 request (requires --features http-client)",
    requiresFeatures: ["http-client"],
    requiresModules: [],
    routes: ["GET /fetch"],
    assets: [],
    source: {
      defaultPath: "src/modules/http_fetch.cpp",
      install: "uvp_install_http_fetch",
      phase: "routes",
    },
  },
  "ws-probe": {
    description:
      "a GET /ws-probe route that sends one frame to UVP_WS_URL and waits for a reply (requires --features ws-client)",
    requiresFeatures: ["ws-client"],
    requiresModules: [],
    routes: ["GET /ws-probe"],
    assets: [],
    source: {
      defaultPath: "src/modules/ws_probe.cpp",
      install: "uvp_install_ws_probe",
      phase: "routes",
    },
  },
  "socks5-proxy": {
    description: "a loopback SOCKS5 listener on UVP_SOCKS5_PORT (requires --features socks5)",
    requiresFeatures: ["socks5"],
    requiresModules: [],
    routes: [],
    assets: [],
    source: {
      defaultPath: "src/modules/socks5_proxy.cpp",
      install: "uvp_install_socks5_proxy",
      phase: "routes",
    },
  },
  "tcp-echo": {
    description: "a loopback TCP echo listener on UVP_TCP_ECHO_PORT (requires --features tcp)",
    requiresFeatures: ["tcp"],
    requiresModules: [],
    routes: [],
    assets: [],
    source: {
      defaultPath: "src/modules/tcp_echo.cpp",
      install: "uvp_install_tcp_echo",
      phase: "routes",
    },
  },
  "udp-echo": {
    description: "a loopback UDP echo listener on UVP_UDP_ECHO_PORT (requires --features udp)",
    requiresFeatures: ["udp"],
    requiresModules: [],
    routes: [],
    assets: [],
    source: {
      defaultPath: "src/modules/udp_echo.cpp",
      install: "uvp_install_udp_echo",
      phase: "routes",
    },
  },
  "http-proxy": {
    description:
      "a loopback HTTP CONNECT/forward proxy listener on UVP_HTTP_PROXY_PORT (requires --features http-proxy)",
    requiresFeatures: ["http-proxy"],
    requiresModules: [],
    routes: [],
    assets: [],
    source: {
      defaultPath: "src/modules/http_proxy.cpp",
      install: "uvp_install_http_proxy",
      phase: "routes",
    },
  },
  "orm-crud": {
    description: "a single-table ORM CRUD API at /orm/items (requires --features db,orm)",
    requiresFeatures: ["orm", "db"],
    requiresModules: [],
    routes: ["POST /orm/items", "GET /orm/items/:id"],
    assets: [],
    source: {
      defaultPath: "src/modules/orm_crud.cpp",
      install: "uvp_install_orm_crud",
      phase: "routes",
    },
  },
};

export const isUvpModule = (value: string): value is UvpModule =>
  (UVP_MODULES as readonly string[]).includes(value);

/** The unknown names in a request, in first-seen order and without repeats. */
export const unknownModules = (names: readonly string[]): readonly string[] => {
  const unknown: string[] = [];
  for (const name of names) {
    if (!isUvpModule(name) && !unknown.includes(name)) unknown.push(name);
  }
  return unknown;
};

/** The names a request gave more than once, in first-repeat order. */
export const duplicateModules = (names: readonly string[]): readonly UvpModule[] => {
  const seen = new Set<string>();
  const duplicated: UvpModule[] = [];
  for (const name of names) {
    if (!isUvpModule(name)) continue;
    if (seen.has(name)) {
      if (!duplicated.includes(name)) duplicated.push(name);
    } else {
      seen.add(name);
    }
  }
  return duplicated;
};

/**
 * The selected modules in the vocabulary's own order.
 *
 * Canonical order rather than the caller's, so two requests that name the same
 * modules generate the same file regardless of how the list was typed. The
 * generated source is a deliverable; making it depend on argument order would
 * make two identical workspaces diff.
 */
export const resolveModules = (names: readonly UvpModule[]): readonly UvpModule[] =>
  UVP_MODULES.filter((module) => names.includes(module));

/**
 * The modules a template composes when the caller names none.
 *
 * `websocket-test` is the template that *is* the four modules put together, so
 * its default is the full set and omitting `--modules` keeps the output it had
 * before the module layer existed. Every other template is a fixed program whose
 * default is no modules; there, `--modules` adds to what the template already
 * registers.
 */
export const defaultModules = (template: string): readonly UvpModule[] =>
  template === "websocket-test"
    ? // Spelled out rather than `UVP_MODULES`: adding a module to the vocabulary
      // must not change what an existing template generates. The four here are
      // the template's previous fixed body, and the evidence log is opt-in.
      ["health", "echo-log", "websocket-echo", "static-console"]
    : [];

/**
 * Why the selected modules cannot be used with these features, or `undefined`.
 *
 * Worded as the refusal `uvp init` prints: the caller can act on it without
 * reading the generated source.
 */
export const moduleFeatureProblem = (
  modules: readonly UvpModule[],
  features: readonly UvpFeature[],
): string | undefined => {
  const missing: UvpFeature[] = [];
  for (const module of modules) {
    for (const feature of UVP_MODULE_DEFINITIONS[module].requiresFeatures) {
      if (!features.includes(feature) && !missing.includes(feature)) missing.push(feature);
    }
  }
  if (missing.length === 0) return undefined;
  const requiring = modules.filter((module) =>
    UVP_MODULE_DEFINITIONS[module].requiresFeatures.some((feature) => missing.includes(feature)),
  );
  return (
    `the ${requiring.join(", ")} module${requiring.length === 1 ? "" : "s"} ` +
    `${requiring.length === 1 ? "needs" : "need"} the ` +
    `${missing.join(" and ")} feature${missing.length === 1 ? "" : "s"}, which this request ` +
    `does not include: pass --features ${[...new Set([...features, ...missing])].join(",")}`
  );
};

/**
 * Why a selected module is missing one it composes, or `undefined`.
 *
 * A module is not silently pulled in: the caller who asked for the console
 * should see that it needs the echo endpoint and the log, because the generated
 * page calls both.
 */
export const moduleDependencyProblem = (modules: readonly UvpModule[]): string | undefined => {
  for (const module of modules) {
    const missing = UVP_MODULE_DEFINITIONS[module].requiresModules.filter(
      (dependency) => !modules.includes(dependency),
    );
    if (missing.length > 0) {
      return (
        `the ${module} module composes ${missing.join(" and ")}, which ` +
        `${missing.length === 1 ? "is" : "are"} not selected: pass ` +
        `--modules ${[...modules, ...missing].join(",")}`
      );
    }
  }
  return undefined;
};

/**
 * Why a module cannot be added to a template that already serves its routes.
 *
 * The check is on the exact registration, which is how the generated app decides
 * it. The message names both sides so the caller can choose: drop the module, or
 * choose a template that does not already serve the path.
 */
export const moduleRouteConflictProblem = (
  modules: readonly UvpModule[],
  template: string,
  templateRouteList: readonly string[],
): string | undefined => {
  for (const module of modules) {
    for (const route of UVP_MODULE_DEFINITIONS[module].routes) {
      if (templateRouteList.includes(route)) {
        return (
          `the ${module} module registers ${route}, which the ${template} template already ` +
          `serves: drop ${module} from --modules, or choose a template that does not serve it`
        );
      }
    }
  }
  return undefined;
};

/**
 * Whether the workspace writes one source file or one per module.
 *
 * `single` is the default and the format every workspace had before this
 * existed; a split workspace is opt-in because its tree is a different shape,
 * not a better one.
 */
export const UVP_MODULE_LAYOUTS = ["single", "split"] as const;
export type UvpModuleLayout = (typeof UVP_MODULE_LAYOUTS)[number];

export const isUvpModuleLayout = (value: unknown): value is UvpModuleLayout =>
  typeof value === "string" && (UVP_MODULE_LAYOUTS as readonly string[]).includes(value);

/** Where one module's source and header land in a split workspace. */
export interface UvpModuleFileMap {
  readonly source: string;
  readonly header: string;
}

/** One `--module-file MODULE=PATH` request, as the CLI parsed it. */
export interface UvpModuleFileAssignment {
  readonly module: string;
  readonly source: string;
}

/** The header a source path derives: the final `.cpp` becomes `.h`. */
export const moduleHeaderPath = (source: string): string => source.replace(/\.cpp$/u, ".h");

/**
 * Files the generator writes itself at the workspace root.
 *
 * A module source is confined to `src/`, so the only one of these it can reach
 * is `src/main.cpp`; the list is spelled out anyway because the rule is "never
 * collide with generated output", and a future module path outside `src/` must
 * inherit it rather than rediscover it.
 */
const RESERVED_GENERATED_PATHS: ReadonlySet<string> = new Set([
  "src/main.cpp",
  "CMakeLists.txt",
  "uvp.json",
  "README.md",
  ".gitignore",
  "public/index.html",
]);

const NON_PORTABLE_CHARACTER = /[<>:"|?*]/u;
const RESERVED_DEVICE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/iu;

const hasControlCharacter = (value: string): boolean => {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
};

/**
 * Why a custom module source path cannot be written, or `undefined`.
 *
 * The rules are deliberately narrow: workspace-relative, under `src/`, a `.cpp`
 * file, with no traversal. A generated project's include paths are relative to
 * the workspace root, so a path outside `src/` would either escape the project
 * or make the include depend on where the build was started — neither is
 * something the caller can see from the flag they typed.
 */
export const moduleSourcePathProblem = (path: string): string | undefined => {
  if (path.length === 0) return "is empty";
  if (path.startsWith("/") || /^[A-Za-z]:/u.test(path) || path.startsWith("~")) {
    return "is absolute; a module source must be relative to the workspace root";
  }
  if (path.includes("\\")) return "uses '\\'; module source paths use '/'";
  if (path.includes("\0") || hasControlCharacter(path)) {
    return "contains a control character";
  }
  for (const segment of path.split("/")) {
    if (segment.length === 0) return "contains an empty path segment";
    if (segment === ".") return "contains a '.' segment";
    if (segment === "..") return "contains a '..' segment, which would escape the workspace";
    if (segment.endsWith(".") || segment.endsWith(" ")) {
      return "has a segment ending in a dot or space, which Windows strips";
    }
    if (NON_PORTABLE_CHARACTER.test(segment)) {
      return "contains a character that is not portable to Windows";
    }
    if (RESERVED_DEVICE.test(segment)) {
      return `uses the reserved device name '${segment}'`;
    }
  }
  if (!path.startsWith("src/")) return "must be under src/";
  if (!path.endsWith(".cpp")) return "must end in .cpp; the header path is derived from it";
  if (RESERVED_GENERATED_PATHS.has(path)) {
    return `is generated by uvp itself; choose another name`;
  }
  return undefined;
};

/**
 * The modules `--module-file` names, whether or not they were also selected.
 *
 * A caller who names a module's file has selected it. The refusal for an unknown
 * name is the vocabulary's (`unknownModules`); this reader only extracts the
 * names so the selection can be completed before those checks run.
 */
export const modulesNamedByAssignments = (
  assignments: readonly UvpModuleFileAssignment[],
): readonly UvpModule[] => {
  const named: UvpModule[] = [];
  for (const assignment of assignments) {
    if (isUvpModule(assignment.module) && !named.includes(assignment.module)) {
      named.push(assignment.module);
    }
  }
  return named;
};

/**
 * Why these `--module-file` assignments cannot be honoured, or `undefined`.
 *
 * Every check runs before the first write. The order is the caller's: an unknown
 * module first (nothing else about its path matters), then a repeated module,
 * then the path itself, then two modules landing on one file. The message names
 * the module and the path so the caller can fix the flag rather than the output.
 */
export const moduleFileAssignmentsProblem = (
  assignments: readonly UvpModuleFileAssignment[],
): string | undefined => {
  const unknown: string[] = [];
  for (const assignment of assignments) {
    if (!isUvpModule(assignment.module) && !unknown.includes(assignment.module)) {
      unknown.push(assignment.module);
    }
  }
  if (unknown.length > 0) {
    return (
      `--module-file names unknown application module${unknown.length === 1 ? "" : "s"}: ` +
      `${unknown.join(", ")}. Known modules: ${UVP_MODULES.join(", ")}.`
    );
  }

  const seenModules = new Set<string>();
  for (const assignment of assignments) {
    if (seenModules.has(assignment.module)) {
      return `--module-file names ${assignment.module} more than once; one module writes one source file.`;
    }
    seenModules.add(assignment.module);
  }

  const sources = new Map<string, UvpModule>();
  const headers = new Map<string, UvpModule>();
  for (const assignment of assignments) {
    const problem = moduleSourcePathProblem(assignment.source);
    if (problem !== undefined) {
      return `--module-file ${assignment.module}=${assignment.source} ${problem}.`;
    }
    const header = moduleHeaderPath(assignment.source);
    const sourceOwner = sources.get(assignment.source);
    if (sourceOwner !== undefined) {
      return (
        `--module-file gives ${sourceOwner} and ${assignment.module} the same source ` +
        `${assignment.source}; each module needs its own file.`
      );
    }
    const headerOwner = headers.get(header);
    if (headerOwner !== undefined) {
      return (
        `--module-file gives ${headerOwner} and ${assignment.module} the same header ` +
        `${header}; each module needs its own file.`
      );
    }
    sources.set(assignment.source, assignment.module as UvpModule);
    headers.set(header, assignment.module as UvpModule);
  }
  return undefined;
};

/**
 * Every selected module's source and header, in the vocabulary's order.
 *
 * The mapping is the manifest's `module_files` value and the renderer's write
 * list, so a caller that reads one sees what the other did. Modules without a
 * source (none of the built-ins today) are omitted rather than given an empty
 * file.
 */
export const resolveModuleFiles = (
  modules: readonly UvpModule[],
  assignments: readonly UvpModuleFileAssignment[] = [],
): Readonly<Partial<Record<UvpModule, UvpModuleFileMap>>> => {
  const overrides = new Map<string, string>();
  for (const assignment of assignments) overrides.set(assignment.module, assignment.source);
  const files: Partial<Record<UvpModule, UvpModuleFileMap>> = {};
  for (const module of resolveModules(modules)) {
    const source = UVP_MODULE_DEFINITIONS[module].source;
    if (source === undefined) continue;
    const path = overrides.get(module) ?? source.defaultPath;
    files[module] = { source: path, header: moduleHeaderPath(path) };
  }
  return files;
};

/**
 * Why the resolved files of a selection cannot all be written, or `undefined`.
 *
 * `moduleFileAssignmentsProblem` checks the flags against each other; this checks
 * the *resolved* map, so an override that lands on another module's default path
 * is refused too. Both are needed: a caller can collide without ever naming the
 * same path twice, which is the case the flag-level check cannot see.
 */
export const moduleFileCollisionProblem = (
  modules: readonly UvpModule[],
  assignments: readonly UvpModuleFileAssignment[] = [],
): string | undefined => {
  const files = resolveModuleFiles(modules, assignments);
  const sources = new Map<string, UvpModule>();
  const headers = new Map<string, UvpModule>();
  for (const module of resolveModules(modules)) {
    const file = files[module];
    if (file === undefined) continue;
    const sourceOwner = sources.get(file.source);
    if (sourceOwner !== undefined) {
      return (
        `the ${sourceOwner} and ${module} modules would both write ${file.source}; ` +
        `give one of them a different file with --module-file.`
      );
    }
    const headerOwner = headers.get(file.header);
    if (headerOwner !== undefined) {
      return (
        `the ${headerOwner} and ${module} modules would both write ${file.header}; ` +
        `give one of them a different file with --module-file.`
      );
    }
    sources.set(file.source, module);
    headers.set(file.header, module);
  }
  return undefined;
};
