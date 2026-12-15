import { FEATURE_REQUIREMENTS } from "./ToolchainProvider.js";
import type { DbScheme } from "./dbDrivers.js";
import { LIBUVCPP_BASELINE } from "../domain/libuvcpp.js";
import {
  DEFAULT_EVENT_PAYLOAD_POLICY,
  type UvpEventPayloadPolicy,
} from "../domain/eventPayloadPolicy.js";
import type { UvpFeature } from "../domain/features.js";
import {
  UVP_FRONTEND_APP_DEFINITIONS,
  UVP_FRONTEND_DEFINITIONS,
  resolveFrontendSelection,
  type FrontendSelection,
  type UvpFrontend,
  type UvpFrontendApp,
  type UvpFrontendSelection,
} from "../domain/frontends.js";
import {
  UVP_MODULE_DEFINITIONS,
  defaultModules,
  isUvpModuleLayout,
  resolveModuleFiles,
  resolveModules,
  type UvpModule,
  type UvpModuleFileAssignment,
  type UvpModuleFileMap,
  type UvpModuleLayout,
} from "../domain/modules.js";
import { frontendAppFiles, NODE_ENGINES } from "./frontendApps.js";
import { frontendFiles, frontendSelector } from "./frontends.js";

/**
 * Workspace templates.
 *
 * A generated workspace is a plain CMake project, not a uvp artifact. It must
 * build with `cmake -S . -B build && cmake --build build` and nothing else
 * installed but libuvcpp. That constraint is what lets a user keep the code
 * after they stop using uvp, and it is the reason nothing here depends on a uvp
 * runtime library being present.
 *
 * Everything below is written against libuvcpp 1.7.0's real headers —
 * `uvcpp_web_app` and friends, whose naming is snake_case and whose methods are
 * chainable. Two details are easy to get wrong and worth stating: the umbrella
 * `<uvcpp.h>` header installs at the include root and covers only handles and
 * requests, so a web service includes `<webapp/...>` directly; and the exported
 * CMake target is namespaced (`uvcpp::uvcpp`), because libuvcpp installs its
 * export set with `NAMESPACE uvcpp::`.
 */

export const TEMPLATE_IDS = [
  "hello-http",
  "rest-api",
  "websocket-echo",
  "websocket-test",
  "soap-service",
  "static-files",
  "http3-service",
  "capi-service",
] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

/**
 * The features a template can honour, for the templates where that is a question.
 *
 * The web templates leave it open, and that is not laxity: they are written
 * against `uvcpp_web_app`, which serves whichever modules the build has, so a
 * feature they do not name in the source is still a real build requirement
 * recorded in `uvp.json` and still checkable against the install.
 *
 * `http3-service` is different for a reason that is not taste. It is written
 * against `uvcpp_http_server`, because `uvcpp_web_app` cannot serve HTTP/3 at
 * all: the web-app layer installs a stream-claim hook for its middleware chain,
 * and the h3 leg refuses that hook — a request that reaches one is answered 500
 * with a line on stderr rather than routed. So this template's feature list is
 * fixed by which headers it includes, and a request for a feature it does not
 * write code for would be a manifest claiming a module the source never touches.
 *
 * `tls` and `http3` are *required* rather than allowed, because h3 runs on QUIC
 * and QUIC has no cleartext mode: an h3 service without a certificate is not a
 * lesser service, it is not an h3 service.
 */
export const TEMPLATE_FEATURE_RULES: Partial<
  Record<
    TemplateId,
    { readonly required: readonly UvpFeature[]; readonly allowed: readonly UvpFeature[] }
  >
> = {
  "http3-service": {
    required: ["tls", "http3"],
    allowed: ["tls", "http3", "http2"],
  },
  "capi-service": {
    required: ["capi"],
    allowed: ["capi"],
  },
};

/**
 * Why this template cannot be asked for these features, or `undefined`.
 *
 * The message is the whole of what the caller needs to act on, and it names the
 * command that would work — a rule stated as "unsupported feature" leaves the
 * caller to work out which combination is supported by trying them.
 */
export const templateFeatureProblem = (
  template: TemplateId,
  features: readonly UvpFeature[],
): string | undefined => {
  const rule = TEMPLATE_FEATURE_RULES[template];
  if (rule === undefined) return undefined;

  const missing = rule.required.filter((feature) => !features.includes(feature));
  if (missing.length > 0) {
    return (
      `the ${template} template serves HTTP/3 over QUIC, which has no cleartext mode, so it ` +
      `needs the ${missing.join(" and ")} feature${missing.length === 1 ? "" : "s"}: ` +
      `pass --features ${[...features, ...missing].join(",")}`
    );
  }

  const refused = features.filter((feature) => !rule.allowed.includes(feature));
  if (refused.length > 0) {
    return (
      `the ${template} template writes code for ${rule.allowed.join(", ")} and nothing else, ` +
      `so ${refused.join(", ")} would be recorded in uvp.json without any code behind it: ` +
      `pass --features ${rule.allowed.join(",")}`
    );
  }

  return undefined;
};

/**
 * The routes a generated service registers, as `METHOD /path`.
 *
 * This is a fact about the generated source, exported because two surfaces need
 * it: `uvp init` prints it, and the first-run documentation names it. Without
 * it a reader has to open `main.cpp` to learn that `hello-http` answers
 * `GET /hello` and not `GET /`, and the natural first request returns 404.
 *
 * `WS` marks a WebSocket endpoint rather than an HTTP method. `serve_static` contributes
 * both the prefix and its subtree, for `GET` and `HEAD`, which is why
 * `static-files` lists four entries for one registration.
 *
 * Keep this beside the templates and update it with them; the tests render each
 * template and look for the registration this table names, so a route that moves
 * fails here rather than in a user's first request.
 */
export const templateRoutes = (
  template: TemplateId,
  features: readonly UvpFeature[],
  modules: readonly UvpModule[] = defaultModules(template),
  frontends: readonly UvpFrontendSelection[] = [],
): readonly string[] => {
  const base: readonly string[] = (() => {
    switch (template) {
      case "hello-http":
        return ["GET /hello"];
      case "rest-api":
        return [
          "GET /healthz",
          "GET /items",
          "GET /items/:id",
          ...(features.includes("db") ? ["POST /items/:id"] : []),
        ];
      case "websocket-echo":
        return ["GET /healthz", "WS /echo"];
      case "websocket-test":
        // Every route this template serves comes from its modules: omitting
        // `--modules` means the full set, and naming a subset composes exactly
        // that subset. A base route here would be a route no module owns and
        // that no selection could remove.
        return [];
      case "soap-service":
        return ["POST /ws"];
      case "static-files":
        return ["GET /healthz", "GET /", "HEAD /", "GET /*path", "HEAD /*path"];
      case "http3-service":
        return ["GET /hello", "GET /healthz"];
      case "capi-service":
        return ["GET /hello"];
    }
  })();
  return [
    ...base,
    ...resolveModules(modules).flatMap((module) => UVP_MODULE_DEFINITIONS[module].routes),
    // A selected frontend adds the document root the source gains below. Where
    // the template or a module already registers one, the routes above already
    // name it, and listing it twice would be a table that disagrees with itself.
    ...(frontendStaticRouteNeeded(template, modules, resolveFrontendSelection(frontends))
      ? STATIC_ROOT_ROUTES
      : []),
  ];
};

/**
 * The four registrations one `serve_static` call adds.
 *
 * Kept as a constant because three places have to agree on them: the route
 * table here, the `static-console` module's entries, and the `static-files`
 * template's. A fifth spelling of the pair is a difference waiting to happen.
 */
const STATIC_ROOT_ROUTES = ["GET /", "HEAD /", "GET /*path", "HEAD /*path"] as const;

/**
 * Whether a frontend selection is what puts a static document root in the source.
 *
 * `static-files` registers one itself, and the `static-console` module registers
 * one for the templates that compose it; in both cases the skin files are served
 * by a call that is already there and the generated source must not add a second
 * one. `http3-service` never qualifies: its routes are registered on
 * `uvcpp_http_server`, which the generated code gives no document root.
 */
const frontendStaticRouteNeeded = (
  template: TemplateId,
  modules: readonly UvpModule[],
  selection: FrontendSelection,
): boolean =>
  selection.app === undefined
    ? selection.pages.length > 0 &&
      template !== "http3-service" &&
      template !== "static-files" &&
      !resolveModules(modules).includes("static-console")
    : // A frontend app owns the document root itself, so the templates that
      // already register one are refused in `WorkspaceService`; this guard is
      // the second half of the same rule, not a different one.
      template !== "http3-service" &&
      template !== "static-files" &&
      template !== "websocket-test" &&
      !resolveModules(modules).includes("static-console");

export interface TemplateInput {
  readonly name: string;
  readonly port: number;
  readonly features: readonly UvpFeature[];
  /**
   * The database driver the workspace declares (the `--db-driver` contract).
   * Absent preserves the pre-existing behavior: the connection string decides.
   */
  readonly dbDriver?: DbScheme;
  /**
   * The application modules to compose.
   *
   * Absent means the template's own default (see `defaultModules`). The set is
   * resolved in the vocabulary's order before it is rendered, so two requests
   * that name the same modules produce the same file.
   */
  readonly modules?: readonly UvpModule[];
  /**
   * What the evidence log keeps of a message payload.
   *
   * Absent means `summary`. The value is compiled into the generated source and
   * recorded in `uvp.json`; it has no meaning without the `evidence-log` module,
   * and `uvp init` refuses it there rather than accepting an option that would
   * change nothing.
   */
  readonly eventPayloads?: UvpEventPayloadPolicy;
  /**
   * The frontend selection to generate.
   *
   * Absent means none. The template's own page — the `static-files`
   * placeholder or the `websocket-test` console — is not a selection and is
   * kept whether or not one is made. Resolved in the vocabulary's order before
   * it is rendered, so two requests that name the same selection produce the
   * same files.
   *
   * A selection of static page sets is served from `public/`; a frontend app
   * writes a `frontend/` project whose build output the generated service
   * serves. The two cannot be combined — both claim the document root — and
   * `WorkspaceService` refuses that request before rendering.
   */
  readonly frontends?: readonly UvpFrontendSelection[];
  /**
   * The frontend app the selection resolved to.
   *
   * Written by `renderTemplate` from `frontends`; fragments read it rather than
   * parsing the selection again, so one boundary owns the interpretation.
   */
  readonly frontendApp?: UvpFrontendApp;
  /**
   * Whether the workspace's modules are rendered into `main.cpp` or one file
   * each.
   *
   * Absent means `single`, which is the layout every workspace had before this
   * option existed: the same inputs must render the same bytes.
   */
  readonly layout?: UvpModuleLayout;
  /**
   * Per-module source overrides, as `--module-file MODULE=PATH` parsed them.
   *
   * Meaningful only in a split layout; `uvp init` derives the header path from
   * each source and refuses a collision before rendering. They are carried as
   * plain data rather than a map so the order the caller typed is available to
   * the error message that reports a duplicate.
   */
  readonly moduleFiles?: readonly UvpModuleFileAssignment[];
  /**
   * The resolved source/header map, written by `renderTemplate`.
   *
   * Fragments read it rather than deriving the header again, so the file that
   * is included is the file that is written.
   */
  readonly resolvedModuleFiles?: Readonly<Partial<Record<UvpModule, UvpModuleFileMap>>>;
}

/** The static page sets this render composes, in the vocabulary's canonical order. */
const selectedFrontends = (input: TemplateInput): readonly UvpFrontend[] =>
  resolveFrontendSelection(input.frontends ?? []).pages;

/** The frontend app this render composes, if the selection named one. */
const selectedFrontendApp = (input: TemplateInput): UvpFrontendApp | undefined =>
  input.frontendApp ?? resolveFrontendSelection(input.frontends ?? []).app;

/** The payload policy this input asks for, before the module is checked. */
const eventPayloadsOf = (input: TemplateInput): UvpEventPayloadPolicy =>
  input.eventPayloads ?? DEFAULT_EVENT_PAYLOAD_POLICY;

export interface GeneratedFile {
  readonly path: string;
  readonly content: string;
}

/** Whether this render puts each module in its own translation unit. */
const isSplit = (input: TemplateInput): boolean => input.layout === "split";

/** The modules whose source is a separate file, in the vocabulary's order. */
const splitModules = (input: TemplateInput): readonly UvpModule[] =>
  isSplit(input)
    ? selectedModules(input).filter((module) => UVP_MODULE_DEFINITIONS[module].source !== undefined)
    : [];

/** The resolved source/header map this render writes. */
const resolvedFilesOf = (
  input: TemplateInput,
): Readonly<Partial<Record<UvpModule, UvpModuleFileMap>>> =>
  input.resolvedModuleFiles ??
  (isSplit(input) ? resolveModuleFiles(selectedModules(input), input.moduleFiles ?? []) : {});

/**
 * The path an include directive names for a workspace file.
 *
 * The generated CMake puts `src/` on the include path, so `src/modules/x.h`
 * is included as `modules/x.h`. Root-relative includes mean a module nested in
 * its own directory can still include a sibling without counting `..` segments,
 * which is what a caller's custom path makes likely.
 */
const includePathOf = (header: string): string => header.replace(/^src\//u, "");

/** A header's include guard, derived from its module and unique path. */
const includeGuardOf = (module: UvpModule, header: string): string =>
  `UVP_MODULE_${module.replace(/[^A-Za-z0-9]+/gu, "_").toUpperCase()}_${header
    .replace(/^src\//u, "")
    .replace(/[^A-Za-z0-9]+/gu, "_")
    .toUpperCase()}_GUARD`;

/** The install calls a phase contributes, in canonical order, or "". */
const moduleInstallBlock = (input: TemplateInput, phase: string): string => {
  if (!isSplit(input)) return "";
  const calls = splitModules(input)
    .filter((module) => UVP_MODULE_DEFINITIONS[module].source?.phase === phase)
    .map((module) => `  ${UVP_MODULE_DEFINITIONS[module].source?.install ?? ""}(app);\n`)
    .join("");
  return calls === "" ? "" : calls;
};

/**
 * The install calls that must precede the template's own routes.
 *
 * `before-routes` is the evidence middleware and `routes` are ordinary handlers.
 * Both are registered before the base routes because exact-path registration
 * order does not matter and this keeps the generated `main` readable as "set up
 * the app, install what observes it, then serve".
 */
const moduleInstallPrefix = (input: TemplateInput): string =>
  moduleInstallBlock(input, "before-routes") + moduleInstallBlock(input, "routes");

/** The install calls that must follow every route, or "". */
const moduleInstallSuffix = (input: TemplateInput): string =>
  moduleInstallBlock(input, "after-routes");

/**
 * The headers `main.cpp` includes for its modules, in canonical order.
 *
 * In a split workspace the header carries the install declaration and whatever
 * the other selected modules call; `main` needs nothing else from the module.
 */
const splitModuleIncludes = (input: TemplateInput): readonly string[] => {
  const files = resolvedFilesOf(input);
  return splitModules(input).flatMap((module) => {
    const file = files[module];
    return file === undefined ? [] : [`#include "${includePathOf(file.header)}"`];
  });
};

/**
 * A compile-time guard.
 *
 * libuvcpp always defines its `UVCPP_*_ENABLE` macros, to 0 or 1. Checking one
 * turns "the headers are missing" or "the module is stubbed out" into a single
 * readable error naming the CMake option to rebuild with, instead of a cascade
 * of unknown-identifier errors inside libuvcpp's own headers.
 */
const featureGuard = (input: TemplateInput): string => {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const feature of input.features) {
    for (const symbol of FEATURE_REQUIREMENTS[feature].configSymbols) {
      if (seen.has(symbol)) continue;
      seen.add(symbol);
      lines.push(
        `#if !${symbol}`,
        `#  error "This service needs libuvcpp built with ${feature} support (${symbol} is 0)."`,
        `#endif`,
      );
    }
  }
  return lines.length === 0 ? "" : `\n${lines.join("\n")}\n`;
};

const cmakeLists = (input: TemplateInput): string => {
  // The switches that would have to be passed to a libuvcpp *source* build. They
  // are emitted as instructions rather than as `option()` calls because a
  // feature cannot be retrofitted into an installed library: this is the one
  // piece of configuration the generated project cannot do for itself.
  const switches = new Set<string>();
  for (const feature of input.features) {
    for (const option of FEATURE_REQUIREMENTS[feature].cmakeOptions) switches.add(option);
  }
  const featureBlock =
    switches.size === 0
      ? `# No optional libuvcpp modules were requested.`
      : `# Modules requested at generation time. libuvcpp has to have been built with
# these on; if you are building it from source, configure it with:
#
#   cmake -S libuvcpp -B build-libuvcpp \\
${[...switches]
  .sort()
  .map((option) => `#     -D${option}=ON \\`)
  .join("\n")}
#     -DCMAKE_INSTALL_PREFIX=/path/to/prefix
#
set(UVP_REQUESTED_FEATURES ${input.features.join(";")})`;

  // In a split workspace every module is a listed translation unit. The list is
  // explicit rather than a glob for the reason the issue gives: a glob makes the
  // generated project's contents depend on what is on disk at configure time,
  // and a file the manifest does not name would still compile.
  const moduleSources = splitModules(input).map((module) => resolvedFilesOf(input)[module]?.source);
  const sourceList = ["src/main.cpp", ...moduleSources]
    .filter((path): path is string => path !== undefined)
    .map((path) => `  ${path}\n`)
    .join("");

  return `cmake_minimum_required(VERSION 3.20)
project(${input.name} LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 14)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

${featureBlock}

# libuvcpp is found two ways, because it ships two ways and neither covers the
# other:
#
#   - \`cmake --install\` writes a package config (lib/cmake/uvcpp), so
#     \`find_package(uvcpp)\` works and yields the namespaced target
#     \`uvcpp::uvcpp\`.
#   - The prebuilt release archives ship pkg-config and *no* CMake config file,
#     so for those the only way in is \`uvcpp.pc\`.
#
# The version floor is enforced on both routes. It is deliberately a floor and
# not a pin: libuvcpp follows semver and the generated code uses API that has
# been stable across the 1.x line.
#
# Point UVCPP_ROOT or CMAKE_PREFIX_PATH at an unpacked release if it is not
# installed in a standard prefix.
find_package(uvcpp ${LIBUVCPP_BASELINE} CONFIG QUIET)

if(uvcpp_FOUND)
  set(UVP_UVCPP_TARGET uvcpp::uvcpp)
  set(UVP_UVCPP_ROUTE "CMake package (\${uvcpp_DIR})")
else()
  find_package(PkgConfig REQUIRED)
  pkg_check_modules(UVCPP REQUIRED IMPORTED_TARGET "uvcpp>=${LIBUVCPP_BASELINE}")
  set(UVP_UVCPP_TARGET PkgConfig::UVCPP)
  set(UVP_UVCPP_ROUTE "pkg-config (\${UVCPP_VERSION})")
endif()

message(STATUS "uvp: libuvcpp via \${UVP_UVCPP_ROUTE}")

add_executable(${input.name}
${sourceList})${
    moduleSources.length === 0
      ? ""
      : `
# Module headers include each other by their path below src/, so src/ is on the
# include path. The paths here are the manifest's, not this file's own choice.
target_include_directories(${input.name} PRIVATE "\${CMAKE_CURRENT_SOURCE_DIR}/src")
`
  }

# The manifest names the executable, and uvp resolves it as build/<name>.
# Multi-configuration generators (Visual Studio, Xcode) would otherwise append a
# per-configuration directory and put it in build/Debug/<name>, so the project
# would build and then not be startable by the tool that generated it. The base
# property covers single-configuration generators; the per-configuration
# properties override its configuration subdirectory on multi-config ones.
set_target_properties(${input.name} PROPERTIES
  RUNTIME_OUTPUT_DIRECTORY "\${CMAKE_BINARY_DIR}")
foreach(uvp_config \${CMAKE_CONFIGURATION_TYPES})
  string(TOUPPER "\${uvp_config}" uvp_config_upper)
  set_target_properties(${input.name} PROPERTIES
    "RUNTIME_OUTPUT_DIRECTORY_\${uvp_config_upper}" "\${CMAKE_BINARY_DIR}")
endforeach()

target_link_libraries(${input.name} PRIVATE \${UVP_UVCPP_TARGET})

# glibc resolves the dependencies of a dependency from that library's own
# DT_RUNPATH, never from the executable's: a prebuilt libuvcpp.so that needs a
# sibling such as libllhttp.so therefore fails to start even though this
# executable's RUNPATH names the directory that holds both. DT_RPATH is
# inherited down the dependency search, so ask the linker for the legacy tag.
# This reaches the build tree only; nothing generated here is installed, and
# macOS resolves indirect dependencies by install name instead.
if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  target_link_options(${input.name} PRIVATE "LINKER:--disable-new-dtags")
endif()

if (MSVC)
  # MSVC reads a source without a BOM in the system code page. On a Chinese
  # Windows install that is GBK (936), so a UTF-8 source with Chinese comments or
  # string literals is decoded as GBK and fails to compile. The generated sources
  # are UTF-8, so /utf-8 tells the compiler both the source and execution
  # charsets are UTF-8; a source that does carry a BOM still compiles the same
  # way, and GCC and Clang already default to UTF-8 in the branch below.
  target_compile_options(${input.name} PRIVATE /W4 /permissive- /utf-8)
else()
  target_compile_options(${input.name} PRIVATE -Wall -Wextra -Wpedantic)
endif()
`;
};

/**
 * The shared preamble.
 *
 * `uvcpp_web_app` declares the handler types in terms of `uvcpp_web_request` and
 * `uvcpp_web_response`, so those headers are included explicitly rather than
 * relied on transitively.
 *
 * Every libuvcpp type lives in `namespace uvcpp`, and the library's own
 * documented examples open with `using namespace uvcpp;`. This file is a
 * translation unit, never a header, so the directive is contained; spelling
 * `uvcpp::` at every use site would add noise to code that is meant to be read
 * as the shape of the service.
 */
const webPreamble = (input: TemplateInput, extra: readonly string[] = []): string => {
  // `std::getenv`, for the TLS and database setups below. Included only when one
  // of them is emitted, so a workspace with neither carries no include it cannot
  // explain. One condition rather than one include per feature, because two
  // features that both read the environment read it the same way and a repeated
  // `#include` is a line a reader has to stop and account for.
  const readsEnvironment = input.features.includes("tls") || input.features.includes("db");
  const featureIncludes = readsEnvironment ? ["#include <cstdlib>"] : [];
  return `#include <webapp/uvcpp_web_app.h>
#include <webapp/uvcpp_web_request.h>
#include <webapp/uvcpp_web_response.h>
${[...featureIncludes, ...extra].map((line) => `${line}\n`).join("")}
#include <iostream>
#include <string>
${featureGuard(input)}
using namespace uvcpp;
`;
};

/**
 * The start/join tail every HTTP template shares.
 *
 * `start()` runs the server on a background thread and returns once bind has
 * resolved, so the port is known — and `bound_port()` reports the port actually
 * taken, which matters when the requested port was 0. Printing before `join()`
 * keeps the readiness line useful to a supervisor that is watching stdout.
 */
const webTail = (input: TemplateInput): string => `
  const int rc = app.start();
  if (rc != 0) {
    std::cerr << "failed to start on port ${String(input.port)}: libuv error " << rc << "\\n";
    return 1;
  }

  std::cout << "listening on " << app.bound_port() << "\\n" << std::flush;
  app.join();
  return 0;
}
`;

/**
 * Which certificate the environment names, and the refusal when it names half of
 * one.
 *
 * Emitted once and used by both certificate setups — the `uvcpp_web_app` one and
 * the `uvcpp_http_server` one — because it is one interpretation of two
 * environment variables, and two copies of it would be two chances to disagree
 * about what an empty value means. The setups differ in what they do with the
 * pair; they do not differ in how they read it.
 */
const certificateFromEnvironment = (): string => `
  const char* cert_file = std::getenv("UVP_TLS_CERT");
  const char* key_file = std::getenv("UVP_TLS_KEY");
  // An empty value counts as "not naming a certificate": \`UVP_TLS_CERT=$CERT\`
  // with CERT unset in the caller's shell is a mistake, and reading it as "no
  // certificate" would quietly do something else instead of reporting it.
  const char* cert = (cert_file != nullptr && cert_file[0] != '\\0') ? cert_file : nullptr;
  const char* key = (key_file != nullptr && key_file[0] != '\\0') ? key_file : nullptr;
  if ((cert == nullptr) != (key == nullptr)) {
    // Half a pair is not a configuration to guess at. The missing half could be
    // the other half of a real certificate or of the self-signed fallback, and
    // only one of those is what the operator meant, so neither is assumed.
    std::cerr << "UVP_TLS_CERT and UVP_TLS_KEY are given together or not at all; "
              << (cert == nullptr ? "UVP_TLS_CERT" : "UVP_TLS_KEY")
              << " is missing or empty. Refusing to start rather than serve something else.\\n";
    return 1;
  }
`;

/**
 * HTTPS, when the workspace declared the `tls` module.
 *
 * A workspace that asked for TLS must not come up serving cleartext. That is the
 * failure this block is built around, and it is the one nobody can see from the
 * outside: a caller who asked for HTTPS and got HTTP has traffic that looks
 * protected from their side and is not. So the two ways to be misconfigured — a
 * half-supplied certificate pair, and a certificate libuvcpp cannot read — both
 * end in `return 1` before `start()`, with the reason naming the file.
 *
 * Where the certificate comes from is the environment's business, because a
 * generated project cannot know where a deployment keeps one, and hardcoding a
 * path into generated source is how a template ends up wrong in every
 * environment but the one it was written in. `enable_self_signed` is the
 * fallback rather than the rule: libuvcpp documents it as for tests and
 * controlled intranets, and it is what makes a freshly generated workspace
 * runnable — a certificate no client should accept without being told to, which
 * uvp's own client refuses rather than trusts.
 *
 * `set_tls_handshake_timeout_ms` is set explicitly, at the framework's own
 * default. It is emitted because the hole it fills is invisible: the framework
 * hands a connection to the application only once the handshake is done, and the
 * idle scan walks the connections it was handed — so a peer that opens a socket
 * and dribbles bytes without ever finishing the handshake is not covered by
 * `idle_timeout_ms` at all. A reader of this file should not have to open
 * libuvcpp's header to learn that the bound exists.
 */
const tlsSetup = (input: TemplateInput): string => {
  if (!input.features.includes("tls")) return "";
  return `
  // HTTPS, because this workspace declared the tls module.
  //
  //   UVP_TLS_CERT=/path/cert.pem UVP_TLS_KEY=/path/key.pem ./${input.name}
  //
  // With neither variable set, a self-signed certificate is generated for
  // localhost. Clients that check certificates will refuse it, which is the
  // point: it is a development certificate, not a deployment one.
${certificateFromEnvironment()}
  if (cert != nullptr) {
    app.enable_ssl(cert, key);
    // enable_ssl reads and checks the pair where it is called, so a path that
    // does not exist or a key that does not match is reported here, naming the
    // file, rather than at the first handshake — where a client sees only a
    // refused connection and the operator sees nothing. It also marks the
    // service TLS-unavailable, so start() would return UV_EINVAL rather than
    // serve cleartext; this check is the one that can say why.
    if (!app.ssl_error().empty()) {
      std::cerr << "TLS is unusable, so this service will not start: " << app.ssl_error() << "\\n";
      return 1;
    }
    std::cout << "serving HTTPS with the certificate in " << cert << "\\n" << std::flush;
  } else {
    app.enable_self_signed("localhost");
    std::cout << "serving HTTPS with a generated self-signed certificate for localhost; "
                 "clients that verify will refuse it. Set UVP_TLS_CERT and UVP_TLS_KEY to "
                 "serve a real one.\\n" << std::flush;
  }
  app.set_tls_handshake_timeout_ms(10000);
`;
};

/**
 * The two lines every web template starts from: the port, and — when the
 * workspace asked for the `http2` module — cleartext HTTP/2.
 *
 * Shared rather than repeated in five templates because the point of the second
 * half is that it is a *consequence* of the declared feature list, and five
 * copies of a consequence is five places for the declaration and the code to
 * drift apart. The declaration is what `uvp doctor --workspace` is asked about,
 * so a workspace that says `http2` and compiles code that never mentions it is a
 * claim with nothing behind it.
 *
 * Only h2c is switched on. HTTP/2 over TLS is already advertised by default in
 * `uvcpp_web_app` and needs no line here; h2c is off by default because
 * recognising an HTTP/2 connection preface on an unencrypted socket is a change
 * in protocol behaviour rather than a negotiation that falls back when it fails.
 *
 * TLS is the same kind of consequence, and it is also what makes WebSocket
 * services in a `tls` workspace speak `wss://` — the TLS filter is in the
 * transport, and WS runs on top of it.
 */
const webAppSetup = (input: TemplateInput): string => {
  const h2c = input.features.includes("http2")
    ? `
  // Cleartext HTTP/2 on this same port, because this workspace declared the
  // http2 module. h1 and h2c share the port and are told apart by the 24-byte
  // connection preface RFC 9113 defines — byte for byte, not by sniffing, and
  // without needing a second port or an Upgrade handshake. Over TLS, h2 is
  // advertised through ALPN already; this is the unencrypted leg.
  app.set_h2c_enabled(true);`
    : "";

  const compression =
    input.features.includes("zlib") || input.features.includes("brotli")
      ? `
#if (defined(UVCPP_ZLIB_ENABLE) && UVCPP_ZLIB_ENABLE) || \\
    (defined(UVCPP_BROTLI_ENABLE) && UVCPP_BROTLI_ENABLE)
  app.set_compression(true);
  app.set_compress_min_body_size(0);
#endif`
      : "";

  return `  uvcpp_web_app app;
  app.set_port(${String(input.port)});${compression}${h2c}${tlsSetup(input)}${evidenceMiddleware(input)}
`;
};

/** The modules this render composes, in the vocabulary's canonical order. */
const selectedModules = (input: TemplateInput): readonly UvpModule[] =>
  resolveModules(input.modules ?? []);

/** What each module needs at the top of the generated file. */
const MODULE_INCLUDES: Readonly<Record<UvpModule, readonly string[]>> = {
  health: [],
  "echo-log": [
    "#include <chrono>",
    "#include <cstdint>",
    "#include <deque>",
    "#include <iomanip>",
    "#include <mutex>",
    "#include <sstream>",
    "#include <utility>",
    "#include <vector>",
  ],
  "evidence-log": [
    "#include <chrono>",
    "#include <cstdint>",
    "#include <deque>",
    "#include <iomanip>",
    "#include <mutex>",
    "#include <sstream>",
    "#include <utility>",
    "#include <vector>",
  ],
  "websocket-echo": ["#include <web/uvcpp_ws_connection.h>"],
  "static-console": [],
  "redis-cache": [
    "#include <redis/uvcpp_redis.h>",
    "#include <cstdlib>",
    "#include <iostream>",
    "#include <memory>",
  ],
  "http-fetch": ["#include <web/uvcpp_http_client.h>", "#include <cstdlib>", "#include <string>"],
  "ws-probe": [
    "#include <webapp/uvcpp_web_ws_client.h>",
    "#include <chrono>",
    "#include <cstdlib>",
    "#include <string>",
    "#include <thread>",
  ],
  "socks5-proxy": [
    "#include <net/uvcpp_socks5_server.h>",
    "#include <cstdlib>",
    "#include <iostream>",
    "#include <thread>",
  ],
  "tcp-echo": [
    "#include <net/uvcpp_tcp_server.h>",
    "#include <cstdlib>",
    "#include <iostream>",
    "#include <thread>",
  ],
  "udp-echo": [
    "#include <net/uvcpp_udp_server.h>",
    "#include <cstdlib>",
    "#include <iostream>",
    "#include <thread>",
  ],
  "http-proxy": [
    "#include <net/uvcpp_http_proxy_server.h>",
    "#include <cstdlib>",
    "#include <iostream>",
    "#include <thread>",
  ],
  "orm-crud": [
    "#include <db/uvcpp_db.h>",
    "#include <orm/uvcpp_orm_model.h>",
    "#include <orm/uvcpp_orm_query.h>",
    "#include <orm/uvcpp_orm_repository.h>",
    "#include <cstdint>",
    "#include <cstdlib>",
    "#include <iostream>",
    "#include <memory>",
    "#include <string>",
    'struct uvp_orm_item {\n  std::int64_t id;\n  std::string name;\n};\nUVCPP_ORM_MODEL(uvp_orm_item, "uvp_orm_items")\nUVCPP_ORM_FIELD(uvp_orm_item, id, "id", UVCPP_ORM_PRIMARY_KEY | UVCPP_ORM_AUTO_INCREMENT)\nUVCPP_ORM_FIELD(uvp_orm_item, name, "name", UVCPP_ORM_NOT_NULL)\nUVCPP_ORM_MODEL_END()\n',
  ],
};

/**
 * What a frontend app needs at the top of the generated file.
 *
 * The service tests for the build output before registering the document root,
 * and the generated C++ standard is C++14, so `<filesystem>` is not available;
 * `<fstream>` is. Emitted only for an app, so a workspace without one carries
 * no include it cannot explain.
 */
const frontendAppIncludes = (input: TemplateInput): readonly string[] =>
  selectedFrontendApp(input) === undefined ? [] : ["#include <fstream>"];

const moduleIncludes = (
  input: TemplateInput,
  options: { readonly except?: readonly string[] } = {},
): readonly string[] => {
  // In a split workspace each module's includes live in its own translation
  // unit; `main.cpp` gains one include per module header instead.
  if (isSplit(input)) return [...splitModuleIncludes(input)];
  const lines: string[] = [];
  for (const module of selectedModules(input)) {
    for (const line of MODULE_INCLUDES[module]) {
      if (options.except?.includes(line) === true) continue;
      if (!lines.includes(line)) lines.push(line);
    }
  }
  return lines;
};

/**
 * The includes a module's own translation unit needs.
 *
 * The header is included first so a header that is not self-contained fails in
 * its own file rather than in whichever module happened to include it first.
 * Feature guards stay in `main.cpp`: they are a statement about the workspace,
 * and repeating them in five files would mean one of them could be edited.
 */
const moduleUnitPreamble = (input: TemplateInput, module: UvpModule, header: string): string => {
  const files = resolvedFilesOf(input);
  const ownHeader = files[module]?.header ?? header;
  const lines = [`#include "${includePathOf(ownHeader)}"`];
  // The header declares the install function in terms of `uvcpp_web_app`, which
  // it includes, so the unit does not repeat that include. The request and
  // response types are named by the handlers below and come in by name.
  lines.push("#include <webapp/uvcpp_web_request.h>", "#include <webapp/uvcpp_web_response.h>");
  if (module === "websocket-echo") lines.push("#include <webapp/uvcpp_web_ws.h>");
  lines.push(...MODULE_INCLUDES[module]);
  if (module === "websocket-echo") lines.push("#include <iostream>");
  lines.push("", "using namespace uvcpp;", "");
  return `${[...new Set(lines)].join("\n")}\n`;
};

/**
 * The cross-module helpers a module's own header declares.
 *
 * A module may call another only when that other is selected, and only through
 * a declared function: the whole point of the split is that a module's state
 * stays in its own translation unit, and a header that exported `g_log` would
 * make the two files one file with a seam.
 */
const MODULE_HEADER_EXPORTS: Readonly<Record<UvpModule, readonly string[]>> = {
  health: [],
  "echo-log": [
    "void uvp_echo_log_push_text(const std::string& text);",
    "void uvp_echo_log_push_binary(const uint8_t* data, size_t len);",
  ],
  "evidence-log": [
    "void uvp_evidence_record_text(const std::string& text);",
    "void uvp_evidence_record_binary(const uint8_t* data, size_t len);",
  ],
  "websocket-echo": [],
  "static-console": [],
  "redis-cache": [],
  "http-fetch": [],
  "ws-probe": [],
  "socks5-proxy": [],
  "tcp-echo": [],
  "udp-echo": [],
  "http-proxy": [],
  "orm-crud": [],
};

/**
 * Which cross-module functions a module's unit includes.
 *
 * `websocket-echo` is the only consumer today: it records into whichever logs
 * the workspace selected. The list is written here rather than inferred so a
 * module that starts calling another has to say so.
 */
const moduleUnitIncludes = (input: TemplateInput, module: UvpModule): readonly string[] => {
  if (module !== "websocket-echo") return [];
  const files = resolvedFilesOf(input);
  const selected = selectedModules(input);
  const lines: string[] = [];
  for (const dependency of ["echo-log", "evidence-log"] as const) {
    const file = files[dependency];
    if (selected.includes(dependency) && file !== undefined) {
      lines.push(`#include "${includePathOf(file.header)}"`);
    }
  }
  return lines;
};

/**
 * A module's generated header.
 *
 * It declares the install function and, for a log, the push functions another
 * module calls. Nothing here names module state: the declarations are the whole
 * cross-module contract, and a caller that needed more would be asking for the
 * two files to become one.
 */
const moduleHeader = (input: TemplateInput, module: UvpModule): string => {
  const definition = UVP_MODULE_DEFINITIONS[module];
  const file = resolvedFilesOf(input)[module];
  const header = file?.header ?? definition.source?.defaultPath ?? "";
  const guard = includeGuardOf(module, header);
  const declaresPush = MODULE_HEADER_EXPORTS[module].length > 0;
  // The push declarations take `std::string` and `uint8_t`; the install
  // declaration takes `uvcpp_web_app`, which the web-app header defines. Both
  // are included here so the header is self-contained: a module unit includes
  // it first, and would otherwise fail in its own file.
  const standardIncludes = declaresPush ? "#include <cstdint>\n#include <string>\n\n" : "";
  return `#ifndef ${guard}
#define ${guard}

#include <webapp/uvcpp_web_app.h>
${standardIncludes}/** Install the ${module} module into a web app. */
void ${definition.source?.install ?? ""}(uvcpp::uvcpp_web_app& app);
${MODULE_HEADER_EXPORTS[module].map((line) => `\n${line}`).join("")}
#endif  // ${guard}
`;
};

/**
 * The state a module's unit owns.
 *
 * `echo-log` and `evidence-log` carry their storage; the others carry none. The
 * body is the same data the single-file renderer puts above `main`, which is
 * what makes the two layouts observably identical rather than two
 * implementations. It stays in an anonymous namespace: only the functions
 * declared in the module header are part of the cross-file contract.
 */
const splitModuleState = (input: TemplateInput, module: UvpModule): string => {
  const body = (() => {
    switch (module) {
      case "health":
      case "static-console":
      case "websocket-echo":
        return "";
      case "redis-cache":
        return REDIS_DECLARATIONS;
      case "http-fetch":
        return HTTP_FETCH_DECLARATIONS;
      case "ws-probe":
        return "";
      case "socks5-proxy":
        return SOCKS5_PROXY_DECLARATIONS;
      case "tcp-echo":
        return TCP_ECHO_DECLARATIONS;
      case "udp-echo":
        return UDP_ECHO_DECLARATIONS;
      case "http-proxy":
        return HTTP_PROXY_DECLARATIONS;
      case "orm-crud":
        return ORM_CRUD_STATE;
      case "echo-log":
        return ECHO_LOG_DECLARATIONS;
      case "evidence-log":
        // The text-summary helper is emitted whenever the module exists. The
        // websocket module is the only caller today, but the record function
        // below uses it too; basing the helper on that caller makes a workspace
        // with evidence-log alone fail to compile.
        return `${evidenceLogDeclarations(eventPayloadsOf(input))}${evidenceMessageHelpers(
          eventPayloadsOf(input),
        )}`;
    }
  })();
  return body === "" ? "" : `\nnamespace {\n${body}\n}  // namespace\n`;
};

/**
 * The functions a module exports to another selected module.
 *
 * They are deliberately outside the anonymous namespace: the header declares
 * them with external linkage, and a definition inside the namespace would be a
 * different, internal function that the caller cannot link to. Their bodies can
 * still use the anonymous-namespace state above, because they are in the same
 * translation unit.
 */
const splitModuleExports = (input: TemplateInput, module: UvpModule): string => {
  switch (module) {
    case "echo-log":
      return `${echoLogPushFunctions()}`;
    case "evidence-log":
      return `${evidencePushFunctions(input, false)}`;
    case "health":
    case "static-console":
    case "websocket-echo":
    case "redis-cache":
    case "http-fetch":
    case "ws-probe":
    case "socks5-proxy":
    case "tcp-echo":
    case "udp-echo":
    case "http-proxy":
    case "orm-crud":
      return "";
  }
};

/**
 * A module's own translation unit.
 *
 * The include of its own header is first, so a header that is not
 * self-contained fails here rather than in whichever module included it first.
 * The unit's includes follow, then its state, then its exported helpers, then
 * the install function whose body is the phase's registrations.
 */
const moduleUnit = (input: TemplateInput, module: UvpModule): string => {
  const definition = UVP_MODULE_DEFINITIONS[module];
  const install = definition.source?.install ?? "";
  const files = resolvedFilesOf(input);
  const header = files[module]?.header ?? definition.source?.defaultPath ?? "";
  const preamble = moduleUnitPreamble(input, module, header);
  const dependencies = moduleUnitIncludes(input, module)
    .map((line) => `${line}\n`)
    .join("");
  return `${preamble}${dependencies}
${splitModuleState(input, module)}${splitModuleExports(input, module)}void ${install}(uvcpp_web_app& app) {
${splitInstallBody(input, module)}}
`;
};

/**
 * The echo log's storage and helpers.
 *
 * One string rather than four fragments because every piece here is private to
 * the log: the endpoint reads `g_log` under its mutex, and the WebSocket handler
 * writes it through `PushLog`. Splitting them would only invite a composition
 * that took half.
 */
const ECHO_LOG_DECLARATIONS = `
// One message as the server saw it. A text payload is kept verbatim; a binary
// payload is a short hex summary and its length, because a test console should
// not turn into an unbounded copy of every byte a peer sent.
struct LogEntry {
  long long ts;
  std::string type;
  std::string payload;
};

constexpr size_t kMaxLogEntries = 100;

std::mutex g_log_mutex;
std::deque<LogEntry> g_log;
size_t g_dropped = 0;

long long NowMs() {
  using namespace std::chrono;
  return duration_cast<milliseconds>(system_clock::now().time_since_epoch()).count();
}

std::string HexSummary(const uint8_t* data, size_t len) {
  const size_t shown = len < 32 ? len : 32;
  std::ostringstream out;
  out << std::hex << std::setfill('0');
  for (size_t i = 0; i < shown; ++i) {
    out << std::setw(2) << static_cast<int>(data[i]);
    if (i + 1 < shown) out << ' ';
  }
  if (len > shown) out << " ...";
  out << " (" << std::dec << len << " bytes)";
  return out.str();
}

// Escape the characters a JSON string cannot carry. The numeric constants keep
// the generated source free of backslash literals, which are the one thing a
// template string makes easy to get wrong.
std::string JsonEscape(const std::string& text) {
  const char quote = static_cast<char>(34);
  const char backslash = static_cast<char>(92);
  std::string out;
  out.reserve(text.size());
  for (char c : text) {
    if (c == quote) {
      out += backslash;
      out += quote;
    } else if (c == backslash) {
      out += backslash;
      out += backslash;
    } else if (c == static_cast<char>(10)) {
      out += backslash;
      out += 'n';
    } else if (c == static_cast<char>(13)) {
      out += backslash;
      out += 'r';
    } else if (c == static_cast<char>(9)) {
      out += backslash;
      out += 't';
    } else if (static_cast<unsigned char>(c) < 32) {
      // The two-letter escapes above cover only three of the control
      // characters a peer may put in a text frame. JSON has no other short
      // spelling, so the rest take the universal form, which keeps the
      // document parseable; emitting the byte would produce a string no
      // parser accepts.
      static const char kHex[] = "0123456789abcdef";
      const unsigned char byte = static_cast<unsigned char>(c);
      out += backslash;
      out += 'u';
      out += '0';
      out += '0';
      out += kHex[(byte >> 4) & 0x0f];
      out += kHex[byte & 0x0f];
    } else {
      out += c;
    }
  }
  return out;
}

void PushLog(LogEntry entry) {
  std::lock_guard<std::mutex> lock(g_log_mutex);
  g_log.push_back(std::move(entry));
  while (g_log.size() > kMaxLogEntries) {
    g_log.pop_front();
    ++g_dropped;
  }
}
`;

/**
 * The evidence log's storage and helpers.
 *
 * The names are prefixed rather than shared with the echo log: a workspace may
 * select both, and two anonymous-namespace definitions of `NowMs` or
 * `HexSummary` would be a redefinition, not a composition.
 *
 * The payload policy is part of the generated source, not a runtime setting.
 * `summary` stores a length and an FNV-1a hash for text and a hex prefix for
 * binary; neither copies a peer's bytes into the log by default, and the
 * endpoint states which policy produced what it returns.
 */
const evidenceLogDeclarations = (payloads: UvpEventPayloadPolicy): string => `
// One event as the service saw it. Fields that do not apply to an event kind
// carry a stated placeholder: 0 for status, -1 for duration, empty strings for
// the WebSocket-only fields on an HTTP event.
struct EvidenceEvent {
  long long ts;
  std::string kind;
  std::string method;
  std::string path;
  int status;
  long long duration_ms;
  std::string direction;
  std::string type;
  std::string payload;
  size_t bytes;
  bool ok;
};

constexpr size_t kMaxEvidenceEvents = 100;
const char* const kEvidencePayloadPolicy = "${payloads}";

std::mutex g_evidence_mutex;
std::deque<EvidenceEvent> g_evidence;
size_t g_evidence_dropped = 0;

long long EvidenceNowMs() {
  using namespace std::chrono;
  return duration_cast<milliseconds>(system_clock::now().time_since_epoch()).count();
}

// The same escaping rule the echo log uses, under its own name so both modules
// can be selected together.
std::string EvidenceJsonEscape(const std::string& text) {
  const char quote = static_cast<char>(34);
  const char backslash = static_cast<char>(92);
  std::string out;
  out.reserve(text.size());
  for (char c : text) {
    if (c == quote) {
      out += backslash;
      out += quote;
    } else if (c == backslash) {
      out += backslash;
      out += backslash;
    } else if (c == static_cast<char>(10)) {
      out += backslash;
      out += 'n';
    } else if (c == static_cast<char>(13)) {
      out += backslash;
      out += 'r';
    } else if (c == static_cast<char>(9)) {
      out += backslash;
      out += 't';
    } else if (static_cast<unsigned char>(c) < 32) {
      static const char kHex[] = "0123456789abcdef";
      const unsigned char byte = static_cast<unsigned char>(c);
      out += backslash;
      out += 'u';
      out += '0';
      out += '0';
      out += kHex[(byte >> 4) & 0x0f];
      out += kHex[byte & 0x0f];
    } else {
      out += c;
    }
  }
  return out;
}

void RecordEvidence(EvidenceEvent entry) {
  std::lock_guard<std::mutex> lock(g_evidence_mutex);
  g_evidence.push_back(std::move(entry));
  while (g_evidence.size() > kMaxEvidenceEvents) {
    g_evidence.pop_front();
    ++g_evidence_dropped;
  }
}
`;

/**
 * The message-payload summaries.
 *
 * Emitted only when a WebSocket module is also selected: they are the payload
 * policy in code, and nothing else calls them. Declaring them unconditionally
 * would leave a service with no message source carrying two unused functions.
 *
 * A hash plus the length identifies a text payload for correlation without
 * retaining bytes that may be sensitive. FNV-1a is written here rather than
 * pulled from a library so the generated project keeps its only dependency.
 *
 * `EvidenceTextSummary` exists only under the `summary` policy: under `verbatim`
 * the message itself is the payload, and emitting a summary function nothing
 * calls would be an unused function in a project that compiles with warnings.
 * The binary summary is emitted under both, because the policy governs text.
 */
const evidenceMessageHelpers = (payloads: UvpEventPayloadPolicy): string =>
  (payloads === "summary"
    ? `std::string EvidenceTextSummary(const std::string& text) {
  unsigned long long hash = 1469598103934665603ULL;
  for (size_t i = 0; i < text.size(); ++i) {
    hash ^= static_cast<unsigned char>(text[i]);
    hash *= 1099511628211ULL;
  }
  std::ostringstream out;
  out << "len=" << text.size() << " fnv1a64=" << std::hex << std::setfill('0')
      << std::setw(16) << hash;
  return out.str();
}

`
    : "") +
  `std::string EvidenceHexSummary(const uint8_t* data, size_t len) {
  const size_t shown = len < 32 ? len : 32;
  std::ostringstream out;
  out << std::hex << std::setfill('0');
  for (size_t i = 0; i < shown; ++i) {
    out << std::setw(2) << static_cast<int>(data[i]);
    if (i + 1 < shown) out << ' ';
  }
  if (len > shown) out << " ...";
  out << " (" << std::dec << len << " bytes)";
  return out.str();
}
`;

/**
 * The middleware that observes HTTP requests.
 *
 * It reads the final status from `on_sent`, which runs after the handler has
 * decided it; at middleware time the chain has not run yet, so the response's
 * status there is only what some earlier middleware set. The snapshot the
 * endpoint returns is taken when its handler starts, so a `GET /api/events`
 * response does not contain the event for its own request — the next call does.
 */
const EVIDENCE_MIDDLEWARE = `
  // Registered before the routes: the chain starts here, and on_sent reports
  // what the handler actually sent.
  app.use([](uvcpp_web_request& req, uvcpp_web_response& resp, uvcpp_web_next next) {
    const std::chrono::steady_clock::time_point started = std::chrono::steady_clock::now();
    const std::string method = req.method_name();
    const std::string path = req.path();
    resp.on_sent([started, method, path](const uvcpp_web_sent_info& sent) {
      const long long elapsed = std::chrono::duration_cast<std::chrono::milliseconds>(
          std::chrono::steady_clock::now() - started).count();
      RecordEvidence({EvidenceNowMs(), "http", method, path, sent.status_code, elapsed,
                      "", "", "", sent.body_bytes, sent.ok});
    });
    next();
  });`;

const evidenceMiddleware = (input: TemplateInput): string =>
  !isSplit(input) && selectedModules(input).includes("evidence-log") ? EVIDENCE_MIDDLEWARE : "";

/**
 * The echo log's push functions, for a split workspace.
 *
 * The single-file renderer calls `PushLog` directly because it lives in the same
 * unit; a split workspace declares these in `echo_log.h` and another module
 * calls them. The body is the same two facts — what arrived, and when — so the
 * HTTP response and the console see identical entries in either layout.
 */
const echoLogPushFunctions = (): string => `
void uvp_echo_log_push_text(const std::string& text) {
  PushLog({NowMs(), "text", text});
}

void uvp_echo_log_push_binary(const uint8_t* data, size_t len) {
  PushLog({NowMs(), "binary", HexSummary(data, len)});
}
`;

/**
 * The evidence log's push functions, for a split workspace.
 *
 * They exist for the same reason as the echo log's, and they apply the payload
 * policy here rather than in the caller: `websocket-echo` passes the text, and
 * whether that text is retained is this module's decision — which is the whole
 * reason the policy is a property of the evidence log.
 */
const evidencePushFunctions = (input: TemplateInput, withMessageHelpers: boolean): string => {
  const textPayload = eventPayloadsOf(input) === "summary" ? "EvidenceTextSummary(text)" : "text";
  return `${
    withMessageHelpers ? evidenceMessageHelpers(eventPayloadsOf(input)) : ""
  }void uvp_evidence_record_text(const std::string& text) {
  RecordEvidence({EvidenceNowMs(), "message", "", "", 0, -1, "received", "text",
                  ${textPayload}, text.size(), true});
}

void uvp_evidence_record_binary(const uint8_t* data, size_t len) {
  RecordEvidence({EvidenceNowMs(), "message", "", "", 0, -1, "received", "binary",
                  EvidenceHexSummary(data, len), len, true});
}
`;
};

/**
 * The install body a phase contributes in a split workspace.
 *
 * For `evidence-log` the middleware is the install body's first and only
 * statement; for the other modules the route registration is. Keeping this
 * per-phase rather than per-module means the renderer never decides order by
 * composition order, which the issue singles out as the correctness risk.
 */
const splitInstallBody = (input: TemplateInput, module: UvpModule): string => {
  if (module !== "evidence-log") return MODULE_ROUTES[module](input);
  return (
    EVIDENCE_MIDDLEWARE +
    "\n\n  // The read-only endpoint reports the events the middleware records.\n" +
    evidenceLogRoute(input)
  );
};

/**
 * The declarations a selection puts above `main`, wrapped only when there are
 * any.
 *
 * An empty anonymous namespace would be legal C++ and a line every reader of a
 * `hello-http --modules health` project would have to account for; the whole
 * block is omitted instead. In a split workspace every module owns its own
 * translation unit, so this block is empty by construction.
 */
const moduleNamespaceBlock = (input: TemplateInput): string => {
  if (isSplit(input)) return "";
  const modules = selectedModules(input);
  const evidence = modules.includes("evidence-log")
    ? evidenceLogDeclarations(eventPayloadsOf(input)) +
      (modules.includes("websocket-echo") ? evidenceMessageHelpers(eventPayloadsOf(input)) : "")
    : "";
  const body = [
    ...(modules.includes("echo-log") ? [ECHO_LOG_DECLARATIONS] : []),
    ...(modules.includes("redis-cache") ? [REDIS_DECLARATIONS] : []),
    ...(modules.includes("http-fetch") ? [HTTP_FETCH_DECLARATIONS] : []),
    ...(modules.includes("socks5-proxy") ? [SOCKS5_PROXY_DECLARATIONS] : []),
    ...(modules.includes("tcp-echo") ? [TCP_ECHO_DECLARATIONS] : []),
    ...(modules.includes("udp-echo") ? [UDP_ECHO_DECLARATIONS] : []),
    ...(modules.includes("http-proxy") ? [HTTP_PROXY_DECLARATIONS] : []),
    ...(modules.includes("orm-crud") ? [ORM_CRUD_STATE] : []),
    ...(evidence === "" ? [] : [evidence]),
  ].join("");
  return body === "" ? "" : `\nnamespace {\n${body}\n}  // namespace\n`;
};

const healthRoute = `
  app.get("/healthz", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    resp.status(200).json_str(R"({"status":"ok"})");
    resp.end();
  });
`;

const echoLogRoute = `
  // The log endpoint reports both what it kept and what the bound dropped.
  // A reader that saw only the entries would not know the window moved.
  app.get("/api/echo-log", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    std::vector<LogEntry> entries;
    size_t dropped = 0;
    {
      std::lock_guard<std::mutex> lock(g_log_mutex);
      entries.assign(g_log.begin(), g_log.end());
      dropped = g_dropped;
    }

    std::string body = R"({"retained":)" + std::to_string(entries.size()) +
                       R"(,"dropped":)" + std::to_string(dropped) + R"(,"entries":[)";
    bool first = true;
    for (const auto& entry : entries) {
      if (!first) body += ",";
      first = false;
      body += R"({"ts":)" + std::to_string(entry.ts) + R"(,"type":")" + entry.type +
              R"(","payload":")" + JsonEscape(entry.payload) + R"("})";
    }
    body += "]}";
    resp.status(200).json_str(body);
    resp.end();
  });
`;

const evidenceLogRoute = (input: TemplateInput): string => `
  // The event endpoint reports the schema, the retention window, the payload
  // policy, and the counters, then the events themselves. It reads a snapshot
  // under the mutex and writes no state; nothing here is persisted.
  app.get("/api/events", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    std::vector<EvidenceEvent> events;
    size_t dropped = 0;
    {
      std::lock_guard<std::mutex> lock(g_evidence_mutex);
      events.assign(g_evidence.begin(), g_evidence.end());
      dropped = g_evidence_dropped;
    }

    // The schema strings use a named raw-string delimiter because the field
    // descriptions contain a close-parenthesis-then-quote pair, which would
    // close an unnamed one.
    std::string body =
        R"j({"schema":{"version":1,"retention":)j" + std::to_string(kMaxEvidenceEvents) +
        R"j(,"window":"the log begins when the process started; earlier events are unobserved, not dropped",)j" +
        R"j("event":{"ts":"unix epoch milliseconds","kind":["http","message"],)j" +
        R"j("method":"HTTP method (kind=http; empty otherwise)",)j" +
        R"j("path":"request path (kind=http; empty otherwise)",)j" +
        R"j("status":"final status code (kind=http; 0 otherwise)",)j" +
        R"j("duration_ms":"elapsed milliseconds (kind=http; -1 otherwise)",)j" +
        R"j("direction":"received (kind=message; empty otherwise)",)j" +
        R"j("type":["text","binary"],"type_note":"kind=message only; empty for http",)j" +
        R"j("payload":"${
          eventPayloadsOf(input) === "summary"
            ? "length and FNV-1a hash for text; hex prefix and length for binary"
            : "the text a peer sent, JSON-escaped; hex prefix and length for binary"
        }",)j" +
        R"j("bytes":"payload or response-body byte length",)j" +
        R"j("ok":"kind=http: the response write succeeded; kind=message: the event was recorded"}},)j" +
        R"j("payload_policy":")j" + kEvidencePayloadPolicy + R"j(","retained":)j" +
        std::to_string(events.size()) + R"(,"dropped":)" + std::to_string(dropped) +
        R"(,"events":[)";
    bool first = true;
    for (const auto& event : events) {
      if (!first) body += ",";
      first = false;
      body += R"({"ts":)" + std::to_string(event.ts) + R"(,"kind":")" +
              EvidenceJsonEscape(event.kind) + R"(","method":")" +
              EvidenceJsonEscape(event.method) + R"(","path":")" +
              EvidenceJsonEscape(event.path) + R"(","status":)" +
              std::to_string(event.status) + R"(,"duration_ms":)" +
              std::to_string(event.duration_ms) + R"(,"direction":")" +
              EvidenceJsonEscape(event.direction) + R"(","type":")" +
              EvidenceJsonEscape(event.type) + R"(","payload":")" +
              EvidenceJsonEscape(event.payload) + R"(","bytes":)" +
              std::to_string(event.bytes) + R"(,"ok":)" +
              (event.ok ? "true" : "false") + "}";
    }
    body += "]}";
    resp.status(200).json_str(body);
    resp.end();
  });
`;

/**
 * The echo endpoint.
 *
 * It records into the log only when the log is selected. The hook is generated
 * rather than always present because `websocket-echo` alone is a supported
 * composition, and a `PushLog` call with no declaration behind it would not
 * compile. The evidence log gets its own hooks under the same rule: a message
 * is an event, and its text is summarized under the stated payload policy.
 */
const websocketEchoRoute = (input: TemplateInput): string => {
  const modules = selectedModules(input);
  const logs = modules.includes("echo-log");
  const evidence = modules.includes("evidence-log");
  // A split workspace calls the other modules through the header functions; the
  // single-file renderer calls local helpers. Both record the same facts.
  const recordText = logs
    ? isSplit(input)
      ? `      uvp_echo_log_push_text(message);\n`
      : `      PushLog({NowMs(), "text", message});\n`
    : "";
  const recordBinary = logs
    ? isSplit(input)
      ? `      uvp_echo_log_push_binary(data, len);\n`
      : `      PushLog({NowMs(), "binary", HexSummary(data, len)});\n`
    : "";
  const evidenceText = evidence
    ? isSplit(input)
      ? `      uvp_evidence_record_text(message);\n`
      : `      RecordEvidence({EvidenceNowMs(), "message", "", "", 0, -1, "received", "text",\n` +
        `                      ${
          eventPayloadsOf(input) === "summary" ? "EvidenceTextSummary(message)" : "message"
        }, message.size(), true});\n`
    : "";
  const evidenceBinary = evidence
    ? isSplit(input)
      ? `      uvp_evidence_record_binary(data, len);\n`
      : `      RecordEvidence({EvidenceNowMs(), "message", "", "", 0, -1, "received", "binary",\n` +
        `                      EvidenceHexSummary(data, len), len, true});\n`
    : "";
  return `
  app.websocket("/ws", [](uvcpp_web_ws_request& ws) {
    uvcpp_ws_connection* connection = ws.connection();
    if (connection == nullptr) return;

    connection->on_text([connection](const std::string& message) {
${recordText}${evidenceText}      connection->send_text(message.data(), message.size());
    });

    connection->on_binary([connection](const uint8_t* data, size_t len) {
${recordBinary}${evidenceBinary}      connection->send_binary(reinterpret_cast<const char*>(data), len);
    });

    connection->on_ping([](const uint8_t* data, size_t len) {
      (void)data;
      std::cout << "[ping] " << len << " bytes\\n" << std::flush;
    });

    connection->on_close([](ws_close_code code, const std::string& reason) {
      std::cout << "[close] code=" << static_cast<int>(code)
                << " reason=" << (reason.empty() ? "(empty)" : reason) << "\\n" << std::flush;
    });
  });
`;
};

/**
 * Parse the one URL shape the outbound client supports.
 *
 * This is deliberately not a general URL parser: the generated module accepts
 * only `http://host[:port]/path`, because that is the surface its feature was
 * tested against. HTTPS, userinfo, queries, and redirects are not invented here;
 * callers that need them should use a dedicated client rather than assuming this
 * one handles them.
 */
const HTTP_FETCH_DECLARATIONS = `
bool uvp_parse_http_fetch_url(const std::string& url,
                              std::string& host,
                              int& port,
                              std::string& path) {
  const std::string prefix = "http://";
  if (url.compare(0, prefix.size(), prefix) != 0) return false;
  const std::string rest = url.substr(prefix.size());
  const std::size_t slash = rest.find('/');
  const std::string authority = slash == std::string::npos ? rest : rest.substr(0, slash);
  path = slash == std::string::npos ? "/" : rest.substr(slash);
  if (authority.empty()) return false;
  const std::size_t colon = authority.rfind(':');
  if (colon == std::string::npos) {
    host = authority;
    port = 80;
  } else {
    host = authority.substr(0, colon);
    const std::string port_text = authority.substr(colon + 1);
    if (host.empty() || port_text.empty()) return false;
    port = std::atoi(port_text.c_str());
  }
  return port > 0 && port <= 65535;
}
`;

const httpFetchRoute = `
  app.get("/fetch", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    const char* env = std::getenv("UVP_FETCH_URL");
    const std::string target =
        (env == nullptr || env[0] == '\\0') ? "http://127.0.0.1:8080/" : std::string(env);
    std::string host;
    std::string path;
    int port = 0;
    if (!uvp_parse_http_fetch_url(target, host, port, path)) {
      resp.status(500).json_str(R"({"error":"UVP_FETCH_URL must be http://host[:port]/path"})");
      resp.end();
      return;
    }

    // This module is a deliberately small reference, not a production proxy.
    // connect_wait/send_wait block the app's loop for at most the two deadlines
    // below; that is why the deadlines are bounded and why the route has no
    // caller-supplied URL.
    uvcpp_http_client client;
    if (client.connect_wait(host.c_str(), port, 3000) != 0) {
      resp.status(502).json_str(R"({"error":"outbound connect failed"})");
      resp.end();
      return;
    }
    uvcpp_http_response upstream;
    if (client.send_wait(uvcpp_http_request::make_get(path), upstream, 5000) != 0) {
      resp.status(502).json_str(R"({"error":"outbound request failed"})");
      resp.end();
      return;
    }
    resp.status(upstream.status_code).body(upstream.body.to_string(),
                                            "text/plain; charset=utf-8");
    resp.end();
  });
`;

const wsProbeRoute = `
  app.get("/ws-probe", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    const char* env = std::getenv("UVP_WS_URL");
    const std::string target =
        (env == nullptr || env[0] == '\\0') ? "ws://127.0.0.1:8080/echo" : std::string(env);
    const std::string payload = "ping";
    uvcpp_web_ws_client client;
    std::string received;
    bool got_text = false;
    int last_error = 0;
    client
        .on_text([&](const std::string& message) {
          received = message;
          got_text = true;
        })
        .on_error([&](int error, const std::string&) { last_error = error; });

    // connect_wait() drives the client's own loop. The exchange below pumps
    // that loop for at most three seconds so a peer that accepts the upgrade
    // and then never answers becomes a 504, not an indefinite request.
    if (client.connect_wait(target, 3000) != 0) {
      resp.status(502).json_str(R"({"error":"websocket connect failed"})");
      resp.end();
      return;
    }
    client.send_text(payload);
    const auto deadline = std::chrono::steady_clock::now() + std::chrono::seconds(3);
    while (!got_text && std::chrono::steady_clock::now() < deadline) {
      client.run(UV_RUN_NOWAIT);
      if (!got_text) std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
    if (!got_text) {
      resp.status(504).json_str(R"({"error":"no websocket reply before the deadline"})");
      resp.end();
      return;
    }
    resp.status(200).body(received, "text/plain; charset=utf-8");
    resp.end();
  });
`;

const SOCKS5_PROXY_DECLARATIONS = `
void uvp_start_socks5_proxy() {
  static bool started = false;
  if (started) return;
  started = true;

  const char* env = std::getenv("UVP_SOCKS5_PORT");
  const int port = (env == nullptr || env[0] == '\\0') ? 1080 : std::atoi(env);
  if (port <= 0 || port > 65535) {
    std::cerr << "UVP_SOCKS5_PORT is not a valid TCP port\\n";
    return;
  }

  // The web-app loop cannot also run the proxy's loop, so the proxy owns one
  // background thread and one loop. It binds loopback only: an unauthenticated
  // proxy reachable from the network is an open relay, not a sample.
  std::thread([port]() {
    uvcpp_socks5_server* server = new uvcpp_socks5_server();
    uvcpp_socks5_server_options options;
    options.allow_no_auth = true;
    options.allow_bind = false;
    options.allow_udp_associate = false;
    options.handshake_timeout_ms = 10000;
    options.upstream_connect_timeout_ms = 10000;
    options.max_connections = 128;
    if (server->set_options(options) != 0) {
      std::cerr << "socks5: set_options failed\\n";
      return;
    }
    if (server->bind("127.0.0.1", port) != 0) {
      std::cerr << "socks5: bind 127.0.0.1:" << port << " failed: " << server->last_error()
                << "\\n";
      delete server;
      return;
    }
    if (server->listen([](const uvcpp_socks5_session_info& info) {
          if (info.status != 0) {
            std::cerr << "socks5: session failed with " << info.status << "\\n";
          }
        }) != 0) {
      std::cerr << "socks5: listen failed: " << server->last_error() << "\\n";
      server->close();
      delete server;
      return;
    }
    std::cerr << "socks5: listening on 127.0.0.1:" << port << "\\n";
    server->run(UV_RUN_DEFAULT);
    delete server;
  }).detach();
}
`;

const socks5ProxyRoute = `
  (void)app;
  uvp_start_socks5_proxy();
`;

const TCP_ECHO_DECLARATIONS = `
void uvp_start_tcp_echo() {
  static bool started = false;
  if (started) return;
  started = true;

  const char* env = std::getenv("UVP_TCP_ECHO_PORT");
  const int port = (env == nullptr || env[0] == '\\0') ? 7000 : std::atoi(env);
  if (port <= 0 || port > 65535) {
    std::cerr << "UVP_TCP_ECHO_PORT is not a valid TCP port\\n";
    return;
  }

  std::thread([port]() {
    uvcpp_tcp_server* server = new uvcpp_tcp_server();
    server->set_read_callback([](uvcpp_tcp_client& client, const net_read_result& read) {
      if (read.is_data()) {
        client.write(read.data, read.size, [](int) {});
      }
    });
    if (server->bind("127.0.0.1", port) != 0) {
      std::cerr << "tcp-echo: bind 127.0.0.1:" << port << " failed\\n";
      delete server;
      return;
    }
    if (server->listen([](uvcpp_tcp_client*) {}) != 0) {
      std::cerr << "tcp-echo: listen failed\\n";
      server->stop();
      delete server;
      return;
    }
    std::cerr << "tcp-echo: listening on 127.0.0.1:" << port << "\\n";
    server->run(UV_RUN_DEFAULT);
    delete server;
  }).detach();
}
`;

const tcpEchoRoute = `
  (void)app;
  uvp_start_tcp_echo();
`;

const UDP_ECHO_DECLARATIONS = `
void uvp_start_udp_echo() {
  static bool started = false;
  if (started) return;
  started = true;

  const char* env = std::getenv("UVP_UDP_ECHO_PORT");
  const int port = (env == nullptr || env[0] == '\\0') ? 7001 : std::atoi(env);
  if (port <= 0 || port > 65535) {
    std::cerr << "UVP_UDP_ECHO_PORT is not a valid UDP port\\n";
    return;
  }

  std::thread([port]() {
    uvcpp_udp_server* server = new uvcpp_udp_server();
    if (server->bind("127.0.0.1", port) != 0) {
      std::cerr << "udp-echo: bind 127.0.0.1:" << port << " failed\\n";
      delete server;
      return;
    }
    if (server->recv_start([server](uvcpp_buf* buf, const char* ip, int sender_port) {
          if (buf != nullptr && ip != nullptr) {
            server->send(ip, sender_port, buf->get_data(), buf->size());
          }
        }) != 0) {
      std::cerr << "udp-echo: recv_start failed\\n";
      server->stop();
      delete server;
      return;
    }
    std::cerr << "udp-echo: listening on 127.0.0.1:" << port << "\\n";
    server->run(UV_RUN_DEFAULT);
    delete server;
  }).detach();
}
`;

const udpEchoRoute = `
  (void)app;
  uvp_start_udp_echo();
`;

const HTTP_PROXY_DECLARATIONS = `
void uvp_start_http_proxy() {
  static bool started = false;
  if (started) return;
  started = true;

  const char* env = std::getenv("UVP_HTTP_PROXY_PORT");
  const int port = (env == nullptr || env[0] == '\\0') ? 8081 : std::atoi(env);
  if (port <= 0 || port > 65535) {
    std::cerr << "UVP_HTTP_PROXY_PORT is not a valid TCP port\\n";
    return;
  }

  std::thread([port]() {
    uvcpp_http_proxy_server* server = new uvcpp_http_proxy_server();
    uvcpp_http_proxy_server_options options;
    options.allow_connect = true;
    options.allow_forward = true;
    options.handshake_timeout_ms = 10000;
    options.upstream_connect_timeout_ms = 10000;
    options.max_connections = 128;
    if (server->set_options(options) != 0) {
      std::cerr << "http-proxy: set_options failed\\n";
      return;
    }
    if (server->bind("127.0.0.1", port) != 0) {
      std::cerr << "http-proxy: bind 127.0.0.1:" << port << " failed: " << server->last_error()
                << "\\n";
      delete server;
      return;
    }
    if (server->listen([](const uvcpp_http_proxy_session_info& info) {
          if (info.status != 0) {
            std::cerr << "http-proxy: session failed with " << info.status << "\\n";
          }
        }) != 0) {
      std::cerr << "http-proxy: listen failed: " << server->last_error() << "\\n";
      server->close();
      delete server;
      return;
    }
    std::cerr << "http-proxy: listening on 127.0.0.1:" << port << "\\n";
    server->run(UV_RUN_DEFAULT);
    delete server;
  }).detach();
}
`;

const httpProxyRoute = `
  (void)app;
  uvp_start_http_proxy();
`;

const ORM_CRUD_STATE = `
std::unique_ptr<uvcpp_db_client> g_orm_db;
bool g_orm_ready = false;

bool EnsureOrmDb() {
  if (g_orm_db) return g_orm_ready;
  g_orm_db.reset(new uvcpp_db_client());
  const char* env = std::getenv("UVP_DATABASE_URL");
  const std::string url = (env == nullptr || env[0] == '\\0')
                              ? std::string("sqlite://uvp_orm.db")
                              : std::string(env);
  if (g_orm_db->open(url) != uvcpp_db_status::OK) {
    std::cerr << "orm-crud: open failed: " << g_orm_db->last_error() << "\\n";
    g_orm_ready = false;
    return false;
  }
  if (g_orm_db->execute(
          "CREATE TABLE IF NOT EXISTS uvp_orm_items ("
          "id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL)",
          nullptr) != uvcpp_db_status::OK) {
    std::cerr << "orm-crud: create table failed: " << g_orm_db->last_error() << "\\n";
    g_orm_ready = false;
    return false;
  }
  g_orm_ready = true;
  return true;
}
`;

const ormCrudRoute = `
  app.post("/orm/items", [](uvcpp_web_request& req, uvcpp_web_response& resp, uvcpp_web_next) {
    if (!EnsureOrmDb()) {
      resp.status(503).json_str(R"({"error":"orm database not ready"})");
      resp.end();
      return;
    }
    const std::string name = req.body_str();
    if (name.empty()) {
      resp.status(400).json_str(R"({"error":"empty name"})");
      resp.end();
      return;
    }
    uvp_orm_item row;
    row.id = 0;
    row.name = name;
    uvcpp_db_value new_id;
    std::string error;
    uvcpp_db_status db_status = uvcpp_db_status::OK;
    const uvcpp_orm_status status =
        uvcpp::insert(*g_orm_db, row, &new_id, &error, &db_status);
    if (status != uvcpp_orm_status::OK || new_id.is_null()) {
      resp.status(500).json_str(std::string(R"({"error":")") + error + R"("})");
      resp.end();
      return;
    }
    resp.status(201).json_str(std::string(R"({"id":)") + std::to_string(new_id.to_int64()) + "}");
    resp.end();
  });

  app.get("/orm/items/:id", [](uvcpp_web_request& req, uvcpp_web_response& resp, uvcpp_web_next) {
    if (!EnsureOrmDb()) {
      resp.status(503).json_str(R"({"error":"orm database not ready"})");
      resp.end();
      return;
    }
    const std::string* id = req.param("id");
    if (id == nullptr) {
      resp.status(400).json_str(R"({"error":"missing id"})");
      resp.end();
      return;
    }
    const std::int64_t raw_id = static_cast<std::int64_t>(std::strtoll(id->c_str(), nullptr, 10));
    uvcpp_db_value pk(raw_id);
    uvp_orm_item row;
    std::string error;
    uvcpp_db_status db_status = uvcpp_db_status::OK;
    const uvcpp_orm_status status =
        uvcpp::find_by_pk(*g_orm_db, pk, &row, &error, &db_status);
    if (status == uvcpp_orm_status::NOT_FOUND) {
      resp.status(404).json_str(R"({"error":"not found"})");
      resp.end();
      return;
    }
    if (status != uvcpp_orm_status::OK) {
      resp.status(500).json_str(std::string(R"({"error":")") + error + R"("})");
      resp.end();
      return;
    }
    resp.status(200).json_str(std::string(R"({"id":)") + std::to_string(row.id) +
                              R"(,"name":")" + row.name + R"("})");
    resp.end();
  });
`;

const staticConsoleRoute = `
  // Run from the project root: a relative document root is resolved there.
  app.serve_static("/", "./public");
`;

/**
 * The Redis cache module's state and lazy connection.
 *
 * The client is owned by the module, not by a route handler. It is created on
 * the app's loop before the first request, and `EnsureRedis` is deliberately
 * idempotent: the single-file layout calls it from the route block, the split
 * layout calls it from the module's install function, and both must be safe if
 * one of them runs first.
 *
 * `is_connected()` is the only readiness answer this module has. A route that
 * arrives before the asynchronous connect completes gets 503 rather than a
 * claim that the key is absent, which is the distinction a cache client needs.
 */
const REDIS_DECLARATIONS = `
std::unique_ptr<uvcpp_redis_client> g_redis_cache;

bool EnsureRedisCache(uvcpp_web_app& app) {
  if (!g_redis_cache) {
    g_redis_cache.reset(new uvcpp_redis_client(app.loop()));
    const char* env = std::getenv("UVP_REDIS_URL");
    const std::string url = (env != nullptr && env[0] != '\\0')
                                ? std::string(env)
                                : std::string("redis://127.0.0.1:6379/0");
    g_redis_cache->connect(url, [](int status) {
      if (status != 0) {
        std::cerr << "redis connect failed: " << status << "\\n";
      }
    });
  }
  return g_redis_cache->is_connected();
}
`;

const redisCacheRoute = `
  EnsureRedisCache(app);

  app.get("/cache/:key",
          [&app](uvcpp_web_request& req, uvcpp_web_response& resp, uvcpp_web_next next) {
            const std::string* key = req.param("key");
            if (key == nullptr) {
              resp.status(400).json_str(R"({"error":"missing key"})");
              resp.end();
              return;
            }
            if (!EnsureRedisCache(app)) {
              resp.status(503).json_str(R"({"error":"redis not connected"})");
              resp.end();
              return;
            }
            uvcpp_web_response* rp = &resp;
            const std::string cache_key = *key;
            const int dispatched =
                g_redis_cache->command({"GET", cache_key},
                                       [rp, next](int status, const uvcpp_redis_value& value) {
                                         if (status != 0) {
                                           rp->status(502).json_str(
                                               R"({"error":"redis command failed"})");
                                         } else if (value.is_null()) {
                                           rp->status(404).json_str(R"({"error":"not found"})");
                                         } else {
                                           rp->status(200).body(value.as_string(),
                                                                "text/plain; charset=utf-8");
                                         }
                                         rp->end();
                                         next();
                                       });
            if (dispatched != 0) {
              resp.status(503).json_str(R"({"error":"redis not accepting commands"})");
              resp.end();
            }
          });

  app.post("/cache/:key",
           [&app](uvcpp_web_request& req, uvcpp_web_response& resp, uvcpp_web_next next) {
             const std::string* key = req.param("key");
             if (key == nullptr) {
               resp.status(400).json_str(R"({"error":"missing key"})");
               resp.end();
               return;
             }
             if (!EnsureRedisCache(app)) {
               resp.status(503).json_str(R"({"error":"redis not connected"})");
               resp.end();
               return;
             }
             const std::string value = req.body_str();
             if (value.empty()) {
               resp.status(400).json_str(R"({"error":"empty body"})");
               resp.end();
               return;
             }
             uvcpp_web_response* rp = &resp;
             const std::string cache_key = *key;
             const int dispatched =
                 g_redis_cache->command({"SET", cache_key, value},
                                        [rp, next](int status, const uvcpp_redis_value& reply) {
                                          if (status != 0 || reply.is_error()) {
                                            rp->status(502).json_str(
                                                R"({"error":"redis command failed"})");
                                          } else {
                                            rp->status(201).json_str(R"({"stored":true})");
                                          }
                                          rp->end();
                                          next();
                                        });
             if (dispatched != 0) {
               resp.status(503).json_str(R"({"error":"redis not accepting commands"})");
               resp.end();
             }
           });
`;

/**
 * The document root a frontend app needs, or nothing.
 *
 * `uvp build` never runs Node, so a freshly generated workspace has no
 * `frontend/dist`. `serve_static` treats a missing document root as a
 * deployment error and answers every request with 500, so the root is
 * registered only once the build wrote its entry file. Before that, `/` says
 * what is missing instead of pretending the frontend is broken.
 *
 * `spa_fallback` makes a client-side route such as `/items/42` answer with the
 * app's `index.html` rather than 404. It applies only to a path that does not
 * exist; a path that is refused by the static server's safety rules is still
 * refused, so the fallback does not turn a probe into a 200.
 */
const frontendAppRoute = (input: TemplateInput): string => {
  const app = selectedFrontendApp(input);
  if (app === undefined) return "";
  const output = UVP_FRONTEND_APP_DEFINITIONS[app].output;
  return `
  // The frontend is optional: \`uvp build\` never runs Node, so this workspace
  // is generated before \`${output}\` exists. serve_static treats a missing
  // document root as a deployment error, so register it only when the build
  // wrote its entry file; until then, say what is missing rather than 500.
  std::ifstream frontend_entry("./${output}/index.html");
  if (frontend_entry.good()) {
    uvcpp_web_static_options frontend_options;
    frontend_options.spa_fallback = true;
    app.serve_static("/", "./${output}", frontend_options);
  } else {
    app.get("/", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
      resp.status(503).body(
          "The frontend has not been built. Run \\"npm ci && npm run build\\" in "
          "frontend/, then restart this service.\\n",
          "text/plain; charset=utf-8");
      resp.end();
    });
  }
`;
};

/**
 * The document-root registration a frontend selection needs, or nothing.
 *
 * A frontend template's own page registers its root itself; this fragment is
 * for the backend templates, which serve no files until a selection asks them
 * to. The registration is emitted after every route, because `serve_static` is
 * a fallback that answers every request it sees — registered earlier, it would
 * win over the exact routes that should.
 */
const frontendStaticRoute = (template: TemplateId, input: TemplateInput): string => {
  if (selectedFrontendApp(input) !== undefined) return frontendAppRoute(input);
  return frontendStaticRouteNeeded(
    template,
    selectedModules(input),
    resolveFrontendSelection(selectedFrontends(input)),
  )
    ? staticConsoleRoute
    : "";
};

const MODULE_ROUTES: Readonly<Record<UvpModule, (input: TemplateInput) => string>> = {
  health: () => healthRoute,
  "echo-log": () => echoLogRoute,
  "evidence-log": evidenceLogRoute,
  "websocket-echo": websocketEchoRoute,
  "static-console": () => staticConsoleRoute,
  "redis-cache": () => redisCacheRoute,
  "http-fetch": () => httpFetchRoute,
  "ws-probe": () => wsProbeRoute,
  "socks5-proxy": () => socks5ProxyRoute,
  "tcp-echo": () => tcpEchoRoute,
  "udp-echo": () => udpEchoRoute,
  "http-proxy": () => httpProxyRoute,
  "orm-crud": () => ormCrudRoute,
};

/** The route registrations a selection adds to a template, in canonical order. */
const moduleRouteBlock = (input: TemplateInput): string =>
  isSplit(input)
    ? ""
    : selectedModules(input)
        .map((module) => MODULE_ROUTES[module](input))
        .join("");

const helloHttpMain = (input: TemplateInput): string =>
  `${webPreamble(input, [...moduleIncludes(input), ...frontendAppIncludes(input)])}${moduleNamespaceBlock(input)}
// A single route, wired by hand. Everything uvp generates ends up looking like
// this: ordinary libuvcpp code that a C++ developer would recognise.
//
// The handler takes a third parameter, next. Leaving it uncalled and ending the
// response is the normal case; calling it would pass the request on to the next
// matching handler.
int main() {
${webAppSetup(input)}${moduleInstallPrefix(input)}
  app.get("/hello", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    resp.status(200).json_str(R"({"message":"Hello, AI"})");
    resp.end();
  });
${moduleRouteBlock(input)}${moduleInstallSuffix(input)}${frontendStaticRoute("hello-http", input)}${webTail(input)}`;

/**
 * `rest-api`'s store, chosen by whether the workspace declared the `db` module.
 *
 * This is the one template whose feature list changes *what the service keeps*
 * rather than how it talks, and it is the reason `db` is the only feature that
 * reaches a web template's route bodies. The alternative — a seventh template
 * that is this one with a database under it — would be two copies of one route
 * table, and the copy nobody edits is the one that drifts.
 *
 * The routes, the status codes and the JSON are the same either way. What the
 * feature buys is durability, which is a fact about where the bytes live and not
 * about what the service says, so a caller that swaps the store keeps their
 * client.
 *
 * On the other web templates `db` remains a build requirement and a guard and
 * nothing more: they have no store for it to back. That is stated in
 * [docs/libuvcpp-features.md](../../docs/libuvcpp-features.md) rather than left
 * for a reader to discover by diffing generated projects.
 */
const restApiMain = (input: TemplateInput): string =>
  input.features.includes("db") ? restApiDatabaseMain(input) : restApiMemoryMain(input);

/**
 * The in-memory store, which is what `rest-api` generates without `db`.
 *
 * A map in the process, so the workspace is runnable with nothing installed but
 * libuvcpp — and, just as much, so that the difference the `db` feature makes is
 * visible: the same requests against the same routes answer from a file instead.
 */
const restApiMemoryMain = (input: TemplateInput): string =>
  `${webPreamble(input, ["#include <unordered_map>", ...moduleIncludes(input), ...frontendAppIncludes(input)])}${moduleNamespaceBlock(input)}
namespace {

// An in-memory store, so the template is runnable with no database. Replace it
// with the db module when the service needs durability — \`uvp init --features db\`
// generates that version of this file.
std::unordered_map<std::string, std::string> g_items = {{"1", "first"}, {"2", "second"}};

std::string JsonItem(const std::string& id, const std::string& value) {
  return std::string(R"({"id":")") + id + R"(","value":")" + value + R"("})";
}

}  // namespace

int main() {
${webAppSetup(input)}${moduleInstallPrefix(input)}
  app.get("/healthz", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    resp.status(200).json_str(R"({"status":"ok"})");
    resp.end();
  });

  app.get("/items", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    std::string body = "[";
    bool first = true;
    for (const auto& entry : g_items) {
      if (!first) body += ",";
      first = false;
      body += JsonItem(entry.first, entry.second);
    }
    body += "]";
    resp.status(200).json_str(body);
    resp.end();
  });

  // ":id" is a single-segment parameter. param() returns a pointer, and a
  // missing parameter is nullptr rather than an empty string — the two are
  // different requests.
  app.get("/items/:id", [](uvcpp_web_request& req, uvcpp_web_response& resp, uvcpp_web_next) {
    const std::string* id = req.param("id");
    if (id == nullptr) {
      resp.status(400).json_str(R"({"error":"missing id"})");
      resp.end();
      return;
    }
    const auto found = g_items.find(*id);
    if (found == g_items.end()) {
      resp.status(404).json_str(R"({"error":"not found"})");
      resp.end();
      return;
    }
    resp.status(200).json_str(JsonItem(found->first, found->second));
    resp.end();
  });
${moduleRouteBlock(input)}${moduleInstallSuffix(input)}${frontendStaticRoute("rest-api", input)}${webTail(input)}`;

/**
 * The db module's headers, as the database-backed template includes them.
 *
 * Four of them, named individually: `<db/uvcpp_db.h>` is the single client and
 * this template uses the pool instead, because a handler that borrows the one
 * client serialises every request behind it. `uvcpp_db_params.h` is included for
 * the bound parameters, and the status and table headers for the two types the
 * callbacks are declared in terms of.
 */
const DATABASE_INCLUDES = [
  "#include <db/uvcpp_db_params.h>",
  "#include <db/uvcpp_db_pool.h>",
  "#include <db/uvcpp_db_status.h>",
  "#include <db/uvcpp_db_table.h>",
] as const;

/**
 * The database-backed service: the same routes as the in-memory template, over
 * `uvcpp_db_pool`.
 *
 * Three things here are about the shape of a request-routed query rather than
 * about SQL, and each is written down where it is used because each fails
 * silently: the handler must not run the query itself (it is on the loop
 * thread), the callback must resume the chain and not only end the response, and
 * the dispatch itself can fail without any callback ever arriving.
 *
 * The connection string is read once, at startup, and the schema is created
 * there too. A service that discovered a missing table on its first request
 * would be reporting a deployment problem as a 500, and the driver's own reason
 * — which is the part worth reading — would be in a log line nobody is looking
 * at yet.
 */
const dbDriverLibraryEnv = (driver: DbScheme): string => {
  switch (driver) {
    case "mysql":
      return "UVCPP_DB_MYSQL_LIBRARY";
    case "postgres":
      return "UVCPP_DB_PGSQL_LIBRARY";
    case "odbc":
      return "UVCPP_DB_ODBC_LIBRARY";
    case "oracle":
      return "UVCPP_DB_ORACLE_LIBRARY";
    case "mongodb":
      return "UVCPP_DB_MONGOC_LIBRARY";
    default:
      return "";
  }
};

/**
 * The URL selection block in the generated db template.
 *
 * Without an explicit `--db-driver` this is the exact text the template always
 * emitted: read UVP_DATABASE_URL, default to a SQLite file. With one, the
 * declared driver is enforced before the pool opens anything — an unset URL on a
 * declared MySQL workspace must not silently become SQLite, and a URL naming a
 * different driver is refused with both names in the message.
 */
const dbUrlSelectionBlock = (input: TemplateInput): string => {
  const declared = input.dbDriver;
  if (declared === undefined) {
    return `  const char* url_env = std::getenv("UVP_DATABASE_URL");
  const std::string url = (url_env != nullptr && url_env[0] != '\\0')
                              ? std::string(url_env)
                              : std::string("sqlite://./${input.name}.db");`;
  }
  const libEnv = dbDriverLibraryEnv(declared);
  const libBlock =
    libEnv === ""
      ? ""
      : `    const char* lib_env = std::getenv("${libEnv}");
    std::cout << "database library: "
              << ((lib_env != nullptr && lib_env[0] != '\\0') ? lib_env : "(system loader)")
              << "\\n";
`;
  return `  const char* url_env = std::getenv("UVP_DATABASE_URL");
  std::string url = (url_env != nullptr && url_env[0] != '\\0')
                        ? std::string(url_env)
                        : std::string("sqlite://./${input.name}.db");
  {
    const size_t colon = url.find(':');
    std::string actual = colon == std::string::npos ? std::string() : url.substr(0, colon);
    for (char& c : actual) {
      if (c >= 'A' && c <= 'Z') c = static_cast<char>(c - 'A' + 'a');
    }
    if (actual == "postgresql") actual = "postgres";
    const char* const declared = "${declared}";
    if ((url_env == nullptr || url_env[0] == '\\0') && std::string(declared) != "sqlite") {
      std::cerr << "db_driver mismatch: workspace declares " << declared
                << ", but UVP_DATABASE_URL is not set (would fall back to sqlite)\\n";
      return 1;
    }
    if (actual != std::string(declared)) {
      std::cerr << "db_driver mismatch: workspace declares " << declared
                << ", but UVP_DATABASE_URL selects "
                << (actual.empty() ? std::string("unknown") : actual) << "\\n";
      return 1;
    }
    std::cout << "database driver: " << declared << "\\n";
${libBlock}  }`;
};

const restApiDatabaseMain = (input: TemplateInput): string =>
  `${webPreamble(input, [...DATABASE_INCLUDES, ...moduleIncludes(input), ...frontendAppIncludes(input)])}${moduleNamespaceBlock(input)}
namespace {

// The schema, created at startup and idempotently, so a deployed service needs
// nothing but a connection string. \`VARCHAR(255)\` for the key rather than TEXT
// because MySQL cannot index a TEXT column without a prefix length; the other
// two dialects take it as written. A deployment with real migrations to run
// should drop this statement rather than keep it as the source of truth.
const char* const kSchema =
    "CREATE TABLE IF NOT EXISTS items (id VARCHAR(255) PRIMARY KEY, value TEXT NOT NULL)";

// A failure body. The status name is the driver's own code and not a guess at
// what went wrong: the enum carries one code for every failed execute, so "the
// key was already taken" and "the connection dropped" arrive here with the same
// name, and the template reports which one it got rather than inventing a
// distinction the layer underneath does not make.
std::string DbError(const char* what, uvcpp_db_status status) {
  return std::string(R"({"error":")") + what + R"(","status":")" +
         uvcpp_db_status_name(status) + R"("})";
}

// The read statements. No trailing semicolon: libuvcpp passes a statement to the
// driver as written, and the three dialects do not agree on whether to accept one.
const char* const kSelectAll = "SELECT id, value FROM items ORDER BY id";
const char* const kSelectOne = "SELECT id, value FROM items WHERE id = ${input.dbDriver === "postgres" ? "$1" : "?"}";

}  // namespace

int main() {
${webAppSetup(input)}${moduleInstallPrefix(input)}
  // Where the database is, from the environment. A generated service cannot know
  // where a deployment keeps its database, and a path hardcoded in generated
  // source is how a template ends up wrong in every environment but the one it
  // was written in.
  //
  //   UVP_DATABASE_URL=postgres://user:pass@127.0.0.1:5432/app ./${input.name}
  //
  // Unset, it opens a SQLite file in the working directory. That default is what
  // makes a freshly generated workspace runnable with nothing installed but
  // libuvcpp — SQLite is a library, not a server — and it is a development
  // default, printed below. The MySQL and PostgreSQL drivers are loaded at run
  // time, so pointing this at one of them needs no rebuild, only the client
  // library on the host.
${dbUrlSelectionBlock(input)}

  // The pool, not the single client: a handler runs on the event loop thread and
  // may not wait on a connection another request is holding. \`init\` opens the
  // first connection here and now, so a connection string that cannot be opened
  // is reported at startup with the driver's own reason instead of as a 500 on
  // the first request that needs it.
  uvcpp_db_pool pool;
  const uvcpp_db_status opened = pool.init(url, 1, 4);
  if (!uvcpp_db_ok(opened)) {
    std::cerr << "cannot open " << url << ": " << uvcpp_db_status_name(opened) << ": "
              << pool.last_error() << "\\n";
    return 1;
  }

  // A bound on every statement the pool runs. Without one, a statement that never
  // returns holds its worker thread for as long as the process lives — and those
  // worker threads are libuv's own, shared with DNS and file IO. The pool is what
  // opens the connections, so it is the only place this can be set.
  pool.set_timeout_ms(5000);

  const uvcpp_db_status created = pool.execute(kSchema, uvcpp_db_params());
  if (!uvcpp_db_ok(created)) {
    std::cerr << "cannot create the items table in " << url << ": "
              << uvcpp_db_status_name(created) << ": " << pool.last_error() << "\\n";
    return 1;
  }

  std::cout << "serving from " << url << "\\n" << std::flush;

  app.get("/healthz", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    // This route does not touch the database, on purpose: it answers whether the
    // process is serving. A database that is down is a fact about the routes that
    // need it, not a reason for the process to look dead.
    resp.status(200).json_str(R"({"status":"ok"})");
    resp.end();
  });

  // GET /items — every row, as the db module's own JSON
  // (\`{"table":…,"columns":[…],"rows":[…]}\`), so the escaping is libuvcpp's and
  // not a hand-rolled encoder's.
  //
  // The query is dispatched rather than run here. A handler runs on the event
  // loop thread and a database call blocks for as long as the server takes, so
  // the handler hands the work to the pool and returns; the callback runs on this
  // loop's thread, exactly once, and writes the response. Three things about that
  // hand-off are worth reading before changing this handler:
  //
  //   - \`next\` is captured **by value**, and that is what tells the framework
  //     this link will resume later, so the chain waits for it rather than
  //     finishing the request the moment the handler returns.
  //   - \`rp->end()\` marks the response written; \`next()\` is what resumes the
  //     chain and sends it. A callback that ends without resuming leaves the
  //     client waiting for a reply that is never sent.
  //   - When the pool cannot dispatch the query it returns non-zero and **never
  //     calls the callback**. That case is answered here, synchronously, or the
  //     request waits forever for a callback that does not exist.
  //
  // \`resp\` itself is not captured: \`rp\` points into the context that \`next\`
  // keeps alive, and it is the pointer the callback needs.
  app.get("/items",
          [&app, &pool](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next next) {
            uvcpp_web_response* const rp = &resp;
            const int dispatched =
                pool.query(app.loop(), kSelectAll,
                           [rp, next](uvcpp_db_status status, const uvcpp_db_table& rows) {
                             if (uvcpp_db_ok(status)) {
                               rp->status(200).json_str(rows.to_json());
                             } else {
                               rp->status(500).json_str(DbError("query failed", status));
                             }
                             rp->end();
                             next();
                           });
            if (dispatched != 0) {
              resp.status(503).json_str(R"({"error":"the database is not accepting work"})");
              resp.end();
            }
          });

  // GET /items/:id — one row, or 404. The value is a bound parameter and never
  // string concatenation into the statement. \`?\` is the placeholder SQLite and
  // MySQL use, and libuvcpp passes it to the driver untranslated — so a
  // PostgreSQL connection string needs \`$1\` here instead, which is a change to
  // this line and to no other.
  app.get("/items/:id",
          [&app, &pool](uvcpp_web_request& req, uvcpp_web_response& resp, uvcpp_web_next next) {
            const std::string* const id = req.param("id");
            if (id == nullptr) {
              resp.status(400).json_str(R"({"error":"missing id"})");
              resp.end();
              return;
            }
            uvcpp_db_params params;
            params.add(*id);
            uvcpp_web_response* const rp = &resp;
            const int dispatched =
                pool.query(app.loop(), kSelectOne, params,
                           [rp, next](uvcpp_db_status status, const uvcpp_db_table& rows) {
                             if (!uvcpp_db_ok(status)) {
                               rp->status(500).json_str(DbError("query failed", status));
                             } else if (rows.empty()) {
                               rp->status(404).json_str(R"({"error":"not found"})");
                             } else {
                               rp->status(200).json_str(rows.to_json());
                             }
                             rp->end();
                             next();
                           });
            if (dispatched != 0) {
              resp.status(503).json_str(R"({"error":"the database is not accepting work"})");
              resp.end();
            }
          });

  // POST /items/:id — store the request body as this item's value.
  //
  // The body is the value verbatim, so this service parses no document format
  // and cannot fail on a malformed one. It is a POST and not a PUT because of
  // what the layer underneath can report: a failed execute carries one status
  // code whether the key was already taken or the connection dropped, so an
  // upsert would be a promise this code cannot keep, and a create that reports
  // the failure is the answer that is true.
  app.post("/items/:id",
           [&app, &pool](uvcpp_web_request& req, uvcpp_web_response& resp, uvcpp_web_next next) {
             const std::string* const id = req.param("id");
             if (id == nullptr) {
               resp.status(400).json_str(R"({"error":"missing id"})");
               resp.end();
               return;
             }
             const std::string value = req.body_str();
             if (value.empty()) {
               resp.status(400).json_str(R"({"error":"empty body"})");
               resp.end();
               return;
             }
             uvcpp_db_params params;
             params.add(*id);
             params.add(value);
             uvcpp_web_response* const rp = &resp;
             const int dispatched =
                 pool.execute(app.loop(), "INSERT INTO items (id, value) VALUES (${input.dbDriver === "postgres" ? "$1, $2" : "?, ?"})", params,
                              [rp, next](uvcpp_db_status status, int64_t affected) {
                                if (!uvcpp_db_ok(status)) {
                                  rp->status(500).json_str(DbError("not stored", status));
                                } else {
                                  // The driver's own count, passed on as a number
                                  // rather than read as a verdict.
                                  rp->status(201).json_str(
                                      std::string(R"({"stored":)") + std::to_string(affected) + "}");
                                }
                                rp->end();
                                next();
                              });
             if (dispatched != 0) {
               resp.status(503).json_str(R"({"error":"the database is not accepting work"})");
               resp.end();
             }
           });
${moduleRouteBlock(input)}${moduleInstallSuffix(input)}${frontendStaticRoute("rest-api", input)}${webTail(input)}`;

const websocketEchoMain = (input: TemplateInput): string => {
  // The template's own handler uses the connection type, so its header is
  // always first; a selected `websocket-echo` module names the same header and
  // must not repeat it.
  const extras = [
    "#include <web/uvcpp_ws_connection.h>",
    ...moduleIncludes(input, { except: ["#include <web/uvcpp_ws_connection.h>"] }),
  ];
  // The template's echo endpoint is the only place its messages arrive, so a
  // selected log has to record them here too; without this hook the log route
  // would answer, truthfully and uselessly, that nothing was ever received.
  const recordText = selectedModules(input).includes("echo-log")
    ? isSplit(input)
      ? `      uvp_echo_log_push_text(message);\n`
      : `      PushLog({NowMs(), "text", message});\n`
    : "";
  return `${webPreamble(input, [...extras, ...frontendAppIncludes(input)])}${moduleNamespaceBlock(input)}
// Registering a WebSocket route implicitly enables WS support, so there is no
// separate enable call. The connection outlives this handler, and the framework
// owns it — never delete it.
int main() {
${webAppSetup(input)}${moduleInstallPrefix(input)}
  app.get("/healthz", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    resp.status(200).json_str(R"({"status":"ok"})");
    resp.end();
  });

  app.websocket("/echo", [](uvcpp_web_ws_request& ws) {
    uvcpp_ws_connection* conn = ws.connection();
    if (conn == nullptr) return;
    conn->on_text([conn](const std::string& message) {
${recordText}      conn->send_text(message.data(), message.size());
    });
    conn->on_close([](ws_close_code code, const std::string& reason) {
      std::cout << "closed: " << static_cast<int>(code) << " " << reason << "\\n" << std::flush;
    });
  });
${moduleRouteBlock(input)}${moduleInstallSuffix(input)}${frontendStaticRoute("websocket-echo", input)}${webTail(input)}`;
};

const websocketTestMain = (input: TemplateInput): string => {
  // The echo endpoint's own include is listed first, then the template's
  // thread-pool header, then the modules' includes. That order is what this
  // template has always emitted; keeping it means a workspace generated with no
  // `--modules` is byte-identical to the one generated before modules existed.
  const modules = selectedModules(input);
  const extras = [
    ...(modules.includes("websocket-echo") ? ["#include <web/uvcpp_ws_connection.h>"] : []),
    "#include <uvcpp/uvcpp_threadpool.h>",
    ...moduleIncludes(input, { except: ["#include <web/uvcpp_ws_connection.h>"] }),
  ];
  // The description has to match the selection: a project composed from
  // `--modules health` serves a health route and nothing else, and the default
  // wording would promise an echo endpoint it does not have.
  const defaults = defaultModules("websocket-test");
  const isDefault =
    modules.length === defaults.length &&
    modules.every((module, index) => module === defaults[index]);
  const description = isDefault
    ? `// A WebSocket test console: a health route, a bounded log of what the server
// received, an echo endpoint, and a static page that drives it. The log is the
// data a first-time user can read back without attaching a debugger.
`
    : modules.length === 0
      ? `// No application modules were selected, so this service registers no routes.
`
      : `// A WebSocket test service composed from the selected application modules:
// ${modules.join(", ")}.
`;
  return `${webPreamble(input, extras)}${moduleNamespaceBlock(input)}
${description}int main() {
  // Size libuv's pool before the first submission; 0 means one per CPU.
  uvcpp_set_threadpool_size(0);
${webAppSetup(input)}${moduleInstallPrefix(input)}
${moduleRouteBlock(input)}${moduleInstallSuffix(input)}${frontendStaticRoute("websocket-test", input)}
${webTail(input)}`;
};

const websocketTestConsole = (input: TemplateInput): string => {
  // The console owns `/`, so the skins a workspace also selected are linked
  // from here rather than from a selector page that would have to replace the
  // console. Relative links resolve under `public/`.
  const frontends = selectedFrontends(input);
  const skins =
    frontends.length === 0
      ? ""
      : `<nav><strong>Static skins:</strong> ${frontends
          .map((frontend) => `<a href="./${frontend}/">${frontend}</a>`)
          .join(" ")}</nav>\n`;
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>${input.name} WebSocket test</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 2rem; max-width: 60rem; }
  textarea { width: 100%; height: 4rem; }
  pre { background: #111; color: #eee; padding: 1rem; min-height: 12rem; overflow: auto; }
  button { margin-right: .5rem; }
  nav { margin: 0 0 1rem; }
  nav a { margin-right: .75rem; }
</style>
<h1>${input.name}</h1>
<p>Connect, send a message, and load the server's bounded echo log.</p>
${skins}<textarea id="message">hello</textarea>
<div>
  <button id="connect">Connect</button>
  <button id="send">Send</button>
  <button id="load-log">Load echo log</button>
</div>
<pre id="output"></pre>
<script>
  let socket = null;
  const output = document.getElementById('output');
  const write = (line) => { output.textContent += line + String.fromCharCode(10); };
  document.getElementById('connect').onclick = () => {
    if (socket !== null) socket.close();
    // The console is served from the same origin as the route, so a page
    // loaded over HTTPS needs the secure scheme: a cleartext socket from a
    // secure page is blocked, and the upgrade would never arrive.
    const scheme = location.protocol === 'https:' ? 'wss://' : 'ws://';
    socket = new WebSocket(scheme + location.host + '/ws');
    socket.onopen = () => write('connected');
    socket.onmessage = (event) => write('recv: ' + event.data);
    socket.onclose = (event) => write('closed: ' + event.code + ' ' + event.reason);
  };
  document.getElementById('send').onclick = () => {
    const text = document.getElementById('message').value;
    if (socket !== null && socket.readyState === WebSocket.OPEN) {
      socket.send(text);
      write('sent: ' + text);
    }
  };
  document.getElementById('load-log').onclick = async () => {
    const response = await fetch('/api/echo-log');
    write(JSON.stringify(await response.json(), null, 2));
  };
</script>
</html>
`;
};

const soapServiceMain = (input: TemplateInput): string =>
  `${webPreamble(input, [...moduleIncludes(input), ...frontendAppIncludes(input)])}${moduleNamespaceBlock(input)}
namespace {

// A hand-written envelope. The wsdl module can generate this from a real WSDL;
// the template keeps it explicit so the shape is visible.
std::string QuoteEnvelope(const std::string& symbol) {
  return std::string(
             R"(<?xml version="1.0" encoding="utf-8"?>)"
             R"(<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">)"
             R"(<soap:Body><GetQuoteResponse xmlns="urn:example:quote">)"
             R"(<Symbol>)") +
         symbol +
         R"(</Symbol><Price>42.00</Price>)"
         R"(</GetQuoteResponse></soap:Body></soap:Envelope>)";
}

}  // namespace

// SOAP 1.1 posts to a single endpoint and dispatches on the SOAPAction header.
// Both the header and the envelope body are the caller's to validate; this
// template answers every request so that the transport is what gets exercised.
int main() {
${webAppSetup(input)}${moduleInstallPrefix(input)}
  app.post("/ws", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    resp.status(200);
    resp.set_header("content-type", "text/xml; charset=utf-8");
    resp.body(QuoteEnvelope("ACME"));
    resp.end();
  });
${moduleRouteBlock(input)}${moduleInstallSuffix(input)}${frontendStaticRoute("soap-service", input)}${webTail(input)}`;

const staticFilesMain = (input: TemplateInput): string =>
  `${webPreamble(input, moduleIncludes(input))}${moduleNamespaceBlock(input)}
// Serve ./public as the document root. serve_static registers four routes — the
// prefix and prefix/*path, each for GET and HEAD — and is a fallback: it always
// answers (404 included) rather than passing the request on. Routes registered
// before it still win on a literal match.
//
// The root is resolved against this process's *working directory*, not against
// the executable's location. Started from anywhere else, every static route
// answers 500 and the reason is not visible in the response, so the expectation
// is printed at startup. Keep the root inside the workspace; a static root
// computed from user input is how directory traversal happens.
int main() {
${webAppSetup(input)}${moduleInstallPrefix(input)}
  app.get("/healthz", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    resp.status(200).json_str(R"({"status":"ok"})");
    resp.end();
  });

  app.serve_static("/", "./public");

  std::cout << "serving ./public — start this binary from the project root, or "
               "static routes will return 500\\n" << std::flush;
${moduleRouteBlock(input)}${moduleInstallSuffix(input)}${webTail(input)}`;

/**
 * The preamble of the one template that does not use `uvcpp_web_app`.
 *
 * `http3-service` is written against `uvcpp_http_server` because the web-app
 * layer's stream-claim hook is refused by the h3 leg — see the note on
 * `TEMPLATE_FEATURE_RULES`. The consequence for this file is that the web-app
 * headers, which carry the config macros into every other template, are not here
 * at all, so `<uvcpp/uvcpp_config.h>` is included explicitly and first: the
 * guards below are the first thing in the file that needs those macros, and a
 * missing include would turn each of them into a compile error about an
 * undefined identifier rather than the guard's own message.
 */
const http3Preamble = (input: TemplateInput): string => `#include <uvcpp/uvcpp_config.h>
#include <ssl/uvcpp_ssl_context.h>
#include <web/uvcpp_http_server.h>
#include <cstdlib>
#include <iostream>
#include <string>
${featureGuard(input)}
using namespace uvcpp;
`;

/**
 * The certificate, for a service that has no cleartext mode to fall back to.
 *
 * It is the same reading of the same two variables that `tlsSetup` does, and
 * deliberately not a second one: `certificateFromEnvironment` owns that
 * interpretation, including what an empty value means. What differs is what
 * happens next. `uvcpp_web_app` is handed the pair through `enable_ssl`, which
 * defers the read to the framework and reports through `ssl_error()`; the plain
 * server wants an `uvcpp_ssl_context` the operator builds, so the loads and the
 * `check_private_key` call are here and each failure names the file it came
 * from. Both refuse to start rather than serve something else, which is the
 * property that matters and the reason these are two spellings of one decision
 * rather than two decisions.
 *
 * The self-signed fallback is kept for the same reason `tlsSetup` keeps it: it
 * is what makes a freshly generated workspace runnable, and it is a certificate
 * no verifying client should accept — which uvp's own h3 probe does not, unless
 * it was told to.
 */
const http3CertificateSetup = (): string => `  uvcpp_ssl_context tls(tls_mode::SERVER);
${certificateFromEnvironment()}
  if (cert != nullptr) {
    if (!tls.load_certificate_file(cert) || !tls.load_private_key_file(key) || !tls.check_private_key()) {
      return Fail("TLS is unusable with " + std::string(cert) + " and " + std::string(key) +
                  ": HTTP/3 runs on QUIC, which has no cleartext mode, so this service will not "
                  "start rather than serve something a caller cannot verify.");
    }
    std::cout << "serving HTTPS with the certificate in " << cert << "\\n" << std::flush;
  } else {
    if (!tls.generate_self_signed("localhost")) {
      return Fail("no UVP_TLS_CERT/UVP_TLS_KEY were given and a self-signed certificate could "
                  "not be generated, so there is nothing for the QUIC leg to present.");
    }
    std::cout << "serving HTTPS with a generated self-signed certificate for localhost; clients "
                 "that verify will refuse it. Set UVP_TLS_CERT and UVP_TLS_KEY to serve a real "
                 "one.\\n" << std::flush;
  }
`;

/**
 * The HTTP/2 lines, when the workspace declared the `http2` module.
 *
 * Both are load-bearing and neither is the default. ALPN is how a TLS client and
 * this server agree on h2 — without a selector the TCP leg answers h1.1 to
 * everyone — and `set_http2_enabled` is off by default on the plain server,
 * which is the opposite of `uvcpp_web_app`. A selector set here applies to the
 * TCP leg only: the QUIC leg negotiates `h3` inside QUIC's own TLS handshake and
 * is not affected by it.
 */
const http3Http2Setup = (input: TemplateInput): string =>
  input.features.includes("http2")
    ? `
  // ALPN for the TCP leg, because this workspace declared the http2 module.
  // Without a selector the TLS listener answers h1.1 to everyone. This affects
  // the TCP leg only: the QUIC leg negotiates h3 inside QUIC's own handshake.
  tls.set_alpn_select_protos({"h2", "http/1.1"});
`
    : "";

/**
 * The `set_http2_enabled` call, and the note about the call that is not beside it.
 *
 * The omission is the interesting half, and it is written into the generated
 * source rather than only into this comment: a reader who knows the other
 * templates will look for `set_h2c_enabled` there, and finding nothing needs to
 * be told why nothing is the answer. h2c is HTTP/2 over a connection *without*
 * TLS, and the only TCP listener this service has carries a TLS context — so no
 * cleartext connection ever reaches the 24-byte preface check that decides h2c,
 * and the call would be a line that compiles, runs, and decides nothing.
 */
const http3Http2Enable = (input: TemplateInput): string =>
  input.features.includes("http2")
    ? `
  // HTTP/2 over TLS on the TCP leg. Off by default on the plain server, which is
  // the opposite of uvcpp_web_app, so it is stated here or h2 never happens. There
  // is no set_h2c_enabled beside it, and that is the decision rather than an
  // omission: h2c is HTTP/2 over a connection *without* TLS, while this listener
  // installs a TLS context — so no cleartext connection reaches h2c's preface
  // check, and the call would compile, run, and decide nothing.
  server.set_http2_enabled(true);`
    : "";

/**
 * An HTTP/3 service: one route table, two listeners.
 *
 * The shape is the point, and it is not obvious from either header alone.
 * `uvcpp_http_server` runs both transports on one loop and one route table, so
 * the routes are registered once and reachable over h1.1, h2 and h3 — the
 * handlers cannot tell which leg a request arrived on, and for a service that
 * only reads a path and writes a body that is the whole story. The two legs are
 * configured separately (`get_tcp_server()->set_ssl_context` and
 * `set_quic_ssl_context`) and can be given different contexts; this template
 * gives them the same one, because a service that presents two certificates is a
 * decision an operator should make deliberately rather than inherit from a
 * template.
 *
 * `bind` is the TCP half and `listen_quic` is the QUIC half; both must be done
 * before `run()`, and `listen()` is what makes the TCP port connectable. The
 * order below is the required one: the QUIC leg needs its TLS context installed
 * before `listen_quic` or it returns `UV_EINVAL` — the framework refuses to open
 * a QUIC endpoint it could not secure.
 */
const http3ServiceMain = (input: TemplateInput): string => `${http3Preamble(input)}
namespace {

/** A response body as text, with the header a caller needs to read it as text. */
void SendText(uvcpp_http_response& resp, http_status status, const std::string& body,
              const char* content_type) {
  resp.status_code = status;
  resp.headers.push_back(http_header{"content-type", content_type});
  resp.body = uvcpp_buf(body);
}

int Fail(const std::string& what) {
  std::cerr << what << "\\n";
  return 1;
}

}  // namespace

// There is no cleartext mode to fall back to and no second port for one: QUIC
// carries its TLS handshake inside the transport, so this service has a
// certificate before it has anything else, and the two listeners below share the
// port number — UDP for HTTP/3, TCP for HTTP/1.1${input.features.includes("http2") ? " and HTTP/2" : ""}.
int main() {
${http3CertificateSetup()}${http3Http2Setup(input)}
  uvcpp_http_server server;

  // One route table for both legs. A handler receives a uvcpp_tcp_client* that is
  // nullptr on the h3 leg, because on that leg there is no TCP connection behind
  // the request — code that uses that pointer has to check it, and this template
  // does not use it at all.
  server.get("/hello", [](uvcpp_http_request&, uvcpp_http_response& resp, uvcpp_tcp_client*) {
    SendText(resp, http_status::OK, "hello over HTTP/3", "text/plain; charset=utf-8");
  });
  server.get("/healthz", [](uvcpp_http_request&, uvcpp_http_response& resp, uvcpp_tcp_client*) {
    SendText(resp, http_status::OK, R"({"status":"ok"})", "application/json");
  });

  // The TCP leg. The handshake timeout is set explicitly, at the framework's own
  // default, because it is the bound that covers the case idle_timeout_ms does
  // not: a peer that opens a connection and never finishes the handshake is not
  // idle by the framework's reckoning.
  server.get_tcp_server()->set_ssl_context(&tls);
  server.get_tcp_server()->set_tls_handshake_timeout_ms(10000);${http3Http2Enable(input)}
  if (server.bind("0.0.0.0", ${String(input.port)}) != 0) {
    return Fail("could not bind TCP port ${String(input.port)}");
  }

  // The QUIC leg. QUIC has no cleartext mode, so this is the call that fails if
  // the context above was not installed.
  server.set_quic_ssl_context(&tls);
  const int quic = server.listen_quic(${String(input.port)}, "0.0.0.0");
  if (quic != 0) {
    return Fail("could not listen for HTTP/3 on UDP ${String(input.port)}: libuv error " +
                std::to_string(quic));
  }

  const int tcp = server.listen();
  if (tcp != 0) return Fail("could not listen: libuv error " + std::to_string(tcp));

  std::cout << "listening on https://127.0.0.1:${String(input.port)} (TCP HTTP/1.1${
    input.features.includes("http2") ? " and HTTP/2" : ""
  }) "
               "and HTTP/3 over QUIC on UDP "
            << server.quic_listen_port() << "\\n" << std::flush;

  const int rc = server.run();
  std::cerr << "the server loop ended with " << rc << "\\n";
  return rc == 0 ? 0 : 1;
}
`;

/**
 * The C ABI template.
 *
 * This is a C++ project whose functionality is implemented through libuvcpp's
 * C interface. The translation unit stays C++ (so it uses the same CMake target
 * and build flags as every other template), but every call into libuvcpp goes
 * through the `uvcpp_c_*` entry points and the C ABI version is checked before
 * the app is created. It deliberately does not write C# or another language:
 * the point is that a C++ caller can use the stable C ABI directly.
 */
const capiServiceMain = (input: TemplateInput): string => `#include <capi/uvcpp_c.h>
${featureGuard(input)}#include <cstdint>
#include <iostream>

namespace {

void on_hello(void* /*user_data*/, uvcpp_c_req* /*req*/, uvcpp_c_resp* resp,
              uvcpp_c_next* /*next*/) {
  uvcpp_c_resp_status(resp, 200);
  uvcpp_c_resp_json_str(resp, R"({"message":"Hello, AI"})");
  uvcpp_c_resp_end(resp);
}

}  // namespace

int main() {
  if (uvcpp_c_abi_version() != UVCPP_C_ABI_VERSION) {
    std::cerr << "libuvcpp C ABI version mismatch: header "
              << UVCPP_C_ABI_VERSION << ", library " << uvcpp_c_abi_version() << "\\n";
    return 1;
  }

  uvcpp_c_app* app = uvcpp_c_app_new();
  if (app == nullptr) {
    std::cerr << "uvcpp_c_app_new failed\\n";
    return 1;
  }

  int rc = uvcpp_c_app_set_host(app, "0.0.0.0");
  if (rc == UVCPP_C_OK) rc = uvcpp_c_app_set_port(app, ${String(input.port)});
  if (rc == UVCPP_C_OK) rc = uvcpp_c_app_get(app, "/hello", on_hello, nullptr);
  if (rc != UVCPP_C_OK) {
    std::cerr << "C ABI setup failed: " << uvcpp_c_strerror(rc) << "\\n";
    uvcpp_c_app_free(app);
    return 1;
  }

  rc = uvcpp_c_app_start_background(app);
  if (rc != UVCPP_C_OK) {
    std::cerr << "C ABI start failed: " << uvcpp_c_strerror(rc) << "\\n";
    uvcpp_c_app_free(app);
    return 1;
  }
  std::cout << "listening on " << uvcpp_c_app_bound_port(app) << std::endl;
  uvcpp_c_app_join(app);
  uvcpp_c_app_free(app);
  return 0;
}
`;

const MAIN_BY_TEMPLATE: Record<TemplateId, (input: TemplateInput) => string> = {
  "hello-http": helloHttpMain,
  "rest-api": restApiMain,
  "websocket-echo": websocketEchoMain,
  "websocket-test": websocketTestMain,
  "soap-service": soapServiceMain,
  "static-files": staticFilesMain,
  "http3-service": http3ServiceMain,
  "capi-service": capiServiceMain,
};

/**
 * The workspace manifest.
 *
 * uvp reads this to learn the project's declared port and binary without
 * guessing at CMake. It is deliberately small and additive.
 *
 * There is no `scheme` field, and that is a decision rather than an omission:
 * the transport is a consequence of the feature list directly below, so a second
 * field stating it could state it differently. `readWorkspaceManifest` — the one
 * owner of this file's meaning — reads the scheme out of `features`.
 */
const manifest = (input: TemplateInput, template: TemplateId): string => {
  const modules = resolveModules(input.modules ?? defaultModules(template));
  const defaults = defaultModules(template);
  // Recorded only when the selection says something the template does not: a
  // manifest for `uvp init` with no `--modules` must stay byte-identical to the
  // one written before modules existed, and a template whose default is the
  // full set has nothing to add by naming it.
  const recordsModules =
    modules.length !== defaults.length ||
    modules.some((module, index) => module !== defaults[index]);
  // Always recorded when the evidence log is selected, including when it is the
  // default policy. Unlike `modules`, this is not a statement about how the
  // selection differs from a template default: it says what the log retains, and
  // a reader who found it absent would have to guess whether that meant
  // `summary` or an older workspace that predates the field.
  const recordsEvidence = modules.includes("evidence-log");
  // Recorded whenever a frontend was selected: unlike `modules`, there is no
  // template default to stay silent about. The template's own page is not a
  // selection and is not recorded — a reader that found a page-set name here
  // can rely on the files existing under `public/<name>/`, and one that found
  // an app name can rely on `frontend/` being generated.
  const frontendApp = selectedFrontendApp(input);
  const frontends =
    frontendApp === undefined
      ? selectedFrontends(input)
      : [...selectedFrontends(input), frontendApp];
  // A split workspace records where each module actually went. The map is the
  // renderer's own, so a reader sees the files that were written rather than the
  // defaults they might have been. `single` records nothing, because every
  // workspace before this option existed has the same shape and a field saying
  // so would change bytes that are meant to be unchanged.
  const moduleFiles = isSplit(input) ? resolvedFilesOf(input) : {};
  const recordsFiles = Object.keys(moduleFiles).length > 0;
  return `${JSON.stringify(
    {
      uvp: 1,
      name: input.name,
      template,
      binary: input.name,
      port: input.port,
      features: input.features,
      ...(input.dbDriver === undefined ? {} : { db_driver: input.dbDriver }),
      ...(recordsModules ? { modules } : {}),
      ...(isSplit(input) ? { module_layout: "split" } : {}),
      ...(recordsFiles ? { module_files: moduleFiles } : {}),
      ...(recordsEvidence ? { evidence: { payloads: eventPayloadsOf(input) } } : {}),
      ...(frontends.length > 0 ? { frontends } : {}),
      requirements: { libuvcpp: `>=${LIBUVCPP_BASELINE}` },
    },
    null,
    2,
  )}\n`;
};

/**
 * The section a `tls` workspace's README needs and the others must not carry.
 *
 * It is here rather than only in the generated source because it is a deployment
 * fact: a service that comes up on a self-signed certificate is something the
 * person running it has to know before a client refuses it, and `uvp.json` says
 * `tls` without saying which kind of certificate that implies.
 */
const tlsReadme = (input: TemplateInput): string => {
  if (!input.features.includes("tls")) return "";
  return `
## TLS

This service serves **HTTPS**, and refuses to start rather than fall back to
cleartext. It takes its certificate from the environment:

\`\`\`bash
UVP_TLS_CERT=/etc/ssl/private/svc.crt UVP_TLS_KEY=/etc/ssl/private/svc.key ./build/${input.name}
\`\`\`

With neither variable set it generates a self-signed certificate for
\`localhost\` and prints a line saying so. That is a development certificate:
every client that checks certificates, uvp's own included, will refuse it.
Setting only one of the two variables is an error and stops the service, because
the missing half could belong to either arrangement.

\`uvp verify\` does not check the certificate unless you pass \`--tls\`, so a
freshly generated workspace verifies out of the box. Passing \`--tls\` makes the
certificate part of the verdict, and a self-signed service then fails the pass
with the reason OpenSSL gave — which is the honest result, and what
\`NODE_EXTRA_CA_CERTS\` is the way out of.
`;
};

/**
 * The section a `db` workspace's README needs and the others must not carry.
 *
 * Four facts here are not visible from the generated source without reading
 * libuvcpp's headers: which connection strings work, that only one of the three
 * dialects needs nothing installed on the host, that the placeholder syntax is
 * the dialect's business rather than the library's, and that the async call
 * shares libuv's default worker pool with DNS and file IO. All four are
 * deployment facts, and the second and fourth are the ones that turn into a
 * mystery at three in the morning.
 */
const databaseReadme = (input: TemplateInput): string => {
  if (!input.features.includes("db")) return "";
  return `
## Database

This service keeps its items in a database, which it reaches through libuvcpp's
db module. The connection string comes from the environment:

\`\`\`bash
UVP_DATABASE_URL=sqlite:///var/lib/${input.name}/app.db ./build/${input.name}
\`\`\`

With it unset the service opens \`./${input.name}.db\` in the working directory
and prints the path it is serving from at startup. That default is a SQLite file
— a library, not a server — and it is what makes a generated workspace runnable
with nothing installed but libuvcpp. \`uvp verify\` starts this service with no
environment, so it verifies against that default.

Three connection strings are accepted:

| Dialect    | Example                                    | Needs on this host     |
| ---------- | ------------------------------------------ | ---------------------- |
| SQLite     | \`sqlite:///var/lib/app.db\`                 | the library only       |
| MySQL      | \`mysql://user:pass@127.0.0.1:3306/app\`     | the client library     |
| PostgreSQL | \`postgres://user:pass@127.0.0.1:5432/app\`  | the client library     |

The drivers are loaded **at run time**, so the project itself still links nothing
but \`uvcpp\` and pointing it at MySQL or PostgreSQL needs no rebuild — but the
client library has to be on the host, and its absence is reported at startup
rather than on the first request.

\`uvp run\` checks the driver before spawning the service. If
\`UVCPP_DB_MYSQL_LIBRARY\`, \`UVCPP_DB_PGSQL_LIBRARY\`, \`UVCPP_DB_ODBC_LIBRARY\`,
\`UVCPP_DB_ORACLE_LIBRARY\`, or \`UVCPP_DB_MONGOC_LIBRARY\` / \`UVCPP_DB_BSON_LIBRARY\`
is set, it is used directly; otherwise uvp probes the loader locations. When the
library is missing the run stops with \`db_driver_missing\` and prints the package
to install or the variable to point at the library, instead of starting a
service that cannot serve its database routes.

Two things to know before pointing this at PostgreSQL:

- The placeholders in \`src/main.cpp\` are \`?\`. PostgreSQL wants \`$1\`, \`$2\`, and
  libuvcpp passes a statement to the driver untranslated, so the three statements
  in that file are the lines to change.
- The schema is created at startup with \`CREATE TABLE IF NOT EXISTS\`. That is
  what keeps a fresh deployment to one environment variable; a deployment with
  migrations of its own should drop the statement.

The pool opens at most 4 connections and sets a 5 s statement timeout on each.
Both are set in \`src/main.cpp\`, on \`pool.init\` and \`pool.set_timeout_ms\`.

Queries run on libuv's worker pool — 4 threads unless \`UV_THREADPOOL_SIZE\` says
otherwise — and that pool is shared with DNS and file IO. A service with more
concurrent database work than that should raise it with \`UV_THREADPOOL_SIZE\` or
\`uvcpp_set_threadpool_size(n)\` **before the first query is dispatched**; after
that the size is fixed for the life of the process.
`;
};

/**
 * The section a Redis workspace's README needs.
 *
 * The connection string is a deployment fact, and the two routes are what a
 * caller can actually ask for. The service is deliberately lazy: it starts even
 * when Redis is down, answers `/healthz`, and returns 503 from cache routes
 * until the asynchronous connection succeeds.
 */
const redisReadme = (input: TemplateInput): string => {
  if (!input.features.includes("redis")) return "";
  return `
## Redis

The \`redis-cache\` module stores a value at \`/cache/:key\` and reads it back.
The connection string comes from \`UVP_REDIS_URL\`:

\`\`\`bash
UVP_REDIS_URL=redis://127.0.0.1:6379/0 ./build/${input.name}
\`\`\`

With it unset the service opens \`redis://127.0.0.1:6379/0\`. The Redis client is
asynchronous: a cache request that arrives before the connection completes
returns \`503\`, and the service keeps running while Redis is unavailable.
\`GET /cache/:key\` returns the value as \`text/plain\`, \`404\` for a missing key,
and \`POST /cache/:key\` stores the request body and returns \`201\`.
`;
};

/**
 * The section an outbound-HTTP workspace's README needs.
 *
 * The target is deployment configuration, not a query parameter: a generated
 * route that fetched an arbitrary URL would be an SSRF surface and would make
 * every request's destination a caller's choice. `UVP_FETCH_URL` fixes one
 * destination, and the route's blocking deadlines are part of the contract.
 */
const httpClientReadme = (input: TemplateInput): string => {
  if (!input.features.includes("http-client")) return "";
  return `
## Outbound HTTP

The \`http-fetch\` module answers \`GET /fetch\` by calling one configured
upstream with libuvcpp's HTTP/1.1 client. Set the target before starting:

\`\`\`bash
UVP_FETCH_URL=http://127.0.0.1:9000/health ./build/${input.name}
\`\`\`

The accepted form is \`http://host[:port]/path\`; HTTPS, userinfo, queries and
redirects are not part of this reference module. The upstream status and body
are returned unchanged when the request succeeds, and a connect or request
failure is a \`502\`. The client calls are synchronous with 3 s and 5 s
deadlines, so the route is a small reference rather than an arbitrary proxy.
`;
};

/**
 * The section an outbound-WebSocket workspace's README needs.
 *
 * The probe is deliberately a single request/reply exchange with a deadline:
 * it demonstrates the client's open/text/error callbacks without pretending to
 * be a persistent gateway or hiding a peer's silence behind a 200.
 */
const wsClientReadme = (input: TemplateInput): string => {
  if (!input.features.includes("ws-client")) return "";
  return `
## WebSocket client

The \`ws-probe\` module answers \`GET /ws-probe\` by opening \`UVP_WS_URL\`,
sending a \`ping\` text frame, waiting at most three seconds for one reply, and
returning the reply. Set the target before starting:

\`\`\`bash
UVP_WS_URL=ws://127.0.0.1:9000/echo ./build/${input.name}
\`\`\`

A failed connect is \`502\`; a peer that never answers before the deadline is
\`504\`, not an empty success. Only \`ws://\` is generated here; TLS (\`wss://\`)
requires a build with OpenSSL and is not claimed by this module.
`;
};

/**
 * The section a workspace with the SOCKS5 module needs.
 *
 * The proxy listens on its own port in its own thread. That is unusual enough
 * to spell out, and the loopback-only, no-auth default is a security fact a
 * reader must not have to discover by probing it.
 */
const socks5Readme = (input: TemplateInput): string => {
  if (!input.features.includes("socks5")) return "";
  return `
## SOCKS5 proxy

The \`socks5-proxy\` module starts a second listener on \`127.0.0.1\` at
\`UVP_SOCKS5_PORT\` (default \`1080\`). The main HTTP service remains on
\`${String(input.port)}\`:

\`\`\`bash
UVP_SOCKS5_PORT=1080 ./build/${input.name}
curl --socks5-hostname 127.0.0.1:1080 http://127.0.0.1:9000/hello
\`\`\`

Only CONNECT is enabled; BIND and UDP ASSOCIATE are off. There is no
authentication and the listener is loopback-only. Do not expose this sample to a
network without an authenticator or target allow-list; a public no-auth proxy is
an open relay.
`;
};

/**
 * The section a workspace with raw TCP/UDP echo modules needs.
 */
const netEchoReadme = (input: TemplateInput): string => {
  const sections: string[] = [];
  if (input.features.includes("tcp")) {
    sections.push(`
## TCP echo

The \`tcp-echo\` module starts a loopback TCP listener on \`UVP_TCP_ECHO_PORT\`
(default \`7000\`). Every byte read is written back to the same client:

\`\`\`bash
UVP_TCP_ECHO_PORT=7000 ./build/${input.name}
\`\`\`
`);
  }
  if (input.features.includes("udp")) {
    sections.push(`
## UDP echo

The \`udp-echo\` module starts a loopback UDP listener on \`UVP_UDP_ECHO_PORT\`
(default \`7001\`). Every datagram is sent back to its sender:

\`\`\`bash
UVP_UDP_ECHO_PORT=7001 ./build/${input.name}
\`\`\`
`);
  }
  return sections.join("");
};

/**
 * The section a workspace with the HTTP proxy module needs.
 */
const httpProxyReadme = (input: TemplateInput): string => {
  if (!input.features.includes("http-proxy")) return "";
  return `
## HTTP proxy

The \`http-proxy\` module starts a loopback HTTP proxy on \`UVP_HTTP_PROXY_PORT\`
(default \`8081\`). Both CONNECT tunnels and absolute-URI forwarding are enabled
and there is no authentication:

\`\`\`bash
UVP_HTTP_PROXY_PORT=8081 ./build/${input.name}
curl -x http://127.0.0.1:8081 http://127.0.0.1:9000/hello
\`\`\`

The listener binds \`127.0.0.1\` only. Do not expose it to a network without an
authenticator; an open forward proxy is an open relay.
`;
};

/**
 * The section a workspace with the ORM CRUD module needs.
 */
const ormCrudReadme = (input: TemplateInput): string => {
  if (!input.features.includes("orm")) return "";
  return `
## ORM CRUD

The \`orm-crud\` module creates \`uvp_orm_items\` and exposes:

- \`POST /orm/items\` with the item name as the request body
- \`GET /orm/items/:id\`

The sample uses SQLite through \`UVP_DATABASE_URL\` (default
\`sqlite://uvp_orm.db\`). It is a single-table reference for libuvcpp's ORM
layer, not a migration system.
`;
};

/**
 * The section a workspace with zlib or brotli compression needs.
 */
const compressionReadme = (input: TemplateInput): string => {
  if (!input.features.includes("zlib") && !input.features.includes("brotli")) return "";
  return `
## Compression

The generated app enables HTTP response compression when \`zlib\` or \`brotli\` is
declared:

\`\`\`bash
curl -H 'Accept-Encoding: gzip' -D - http://127.0.0.1:${String(input.port)}/hello -o /dev/null
\`\`\`

The response carries \`content-encoding: gzip\` (or \`br\` for brotli) and
\`vary: accept-encoding\`. A libuvcpp build without the matching encoder is
refused by \`uvp doctor\`.
`;
};

const capiReadme = (input: TemplateInput): string => `
## C ABI

This is a C++ project that calls libuvcpp through its stable C interface
(\`<capi/uvcpp_c.h>\`). It checks \`UVCPP_C_ABI_VERSION\` against the library,
creates an app with \`uvcpp_c_app_new()\`, registers \`GET /hello\`, and starts the
C-ABI web app in the background. Only \`uvcpp_c_*\` calls belong in this template;
do not add C# or bindings in another language here.

\`\`\`bash
curl http://127.0.0.1:${String(input.port)}/hello
\`\`\`

\`GET /hello\` returns \`{"message":"Hello, AI"}\`.
`;

/**
 * The section an HTTP/3 workspace's README needs and the others must not carry.
 *
 * Two things about this service are not visible from the source in the way they
 * are for the others: that it answers on two transports with one route table,
 * and that the ordinary tools a reader would reach for do not speak the second
 * one. Both are deployment facts, so both are stated here.
 */
const http3Readme = (input: TemplateInput): string => `
## HTTP/3

This service puts **one route table on two transports**:

| Transport | Protocol | Port |
| --------- | ------------------------- | ---- |
| UDP | HTTP/3 over QUIC | ${String(input.port)} |
| TCP | HTTP/1.1${input.features.includes("http2") ? " and HTTP/2" : ""} over TLS | ${String(input.port)} |

A handler cannot tell which leg a request arrived on, so the routes above are
reachable over any of them. The TCP leg is what the port number in \`uvp.json\`
refers to, and it is the one a browser or \`curl\` will use without being told
anything.

Talking to the QUIC leg takes a client that speaks HTTP/3 — \`curl\` does not
unless it was built with \`--http3\`. \`uvp http\` does, through the probe it
keeps for exactly this:

\`\`\`bash
uvp http https://127.0.0.1:${String(input.port)}/hello --http-version 3 --no-tls
\`\`\`

Both legs present the same certificate, which here is the generated self-signed
one — so a client that verifies refuses it, and \`--no-tls\` is what a request
against a freshly generated service needs. uvp does not skip the check on the
caller's behalf: with it on, the request is refused before anything is spawned,
and with it off the result says \`verification: not_checked\` rather than
claiming a chain it never examined.
`;

/**
 * How to change the port, which is not the same instruction for every template.
 *
 * The web-app templates take theirs from `set_port`; `http3-service` is written
 * against the plain server and binds it in `bind` and `listen_quic`. A README
 * that named the wrong function would send a reader to edit a line their project
 * does not contain — and the reader most likely to follow it is the one whose
 * port is already busy, which is exactly when nothing else works either.
 */
const portNote = (template: TemplateId, input: TemplateInput): string => {
  const recorded = "the port is also recorded in `uvp.json` so tooling can find it.";
  return template === "http3-service"
    ? `The service listens on port ${String(input.port)} over both transports. If that port is
busy, change the number in \`server.bind\` and \`server.listen_quic\` in \`src/main.cpp\` —
${recorded}`
    : `The service listens on port ${String(input.port)}. If that port is busy, edit
\`set_port\` in \`src/main.cpp\` — ${recorded}`;
};

/**
 * The section a workspace with static skins needs and the others must not carry.
 *
 * Two facts here are not visible from the generated C++: where each skin is
 * served, and that the pages load nothing from the network. Both matter to a
 * reader testing the workspace offline — a page that silently needed a CDN
 * would look broken rather than static.
 */
const frontendReadme = (template: TemplateId, input: TemplateInput): string => {
  const app = selectedFrontendApp(input);
  if (app !== undefined) {
    const output = UVP_FRONTEND_APP_DEFINITIONS[app].output;
    return `
## Frontend

The workspace includes a \`${app}\` single-page app in \`frontend/\`, built by Vite.
It is not part of the CMake project: \`uvp build\` never runs Node and the service
starts whether or not the frontend has been built.

\`\`\`bash
cd frontend
npm ci
npm run build
\`\`\`

The build writes \`${output}\`, which the service serves at \`/\`. The generated
\`src/main.cpp\` checks for \`${output}/index.html\` at startup, so build before
starting the service, or restart it after a build. Until that file exists, \`/\`
answers \`503\` with the instruction to build. A client-side route that does not
exist answers with the app's \`index.html\`.

Node \`${NODE_ENGINES}\` is a prerequisite for \`frontend/\` only. Nothing in the
generated C++ project, \`uvp build\`, or \`uvp run\` needs it.
`;
  }
  const frontends = selectedFrontends(input);
  if (frontends.length === 0) return "";
  const list = frontends
    .map((frontend) => `- \`/${frontend}/\` — ${UVP_FRONTEND_DEFINITIONS[frontend].description}`)
    .join("\n");
  const selector =
    template === "websocket-test" && selectedModules(input).includes("static-console")
      ? "The console at `/` links each skin."
      : "The page at `/` lists the skins.";
  return `
## Frontend

The service serves \`./public\` as its document root. The selected static skins are:

${list}

${selector} Each skin is plain HTML, CSS, and JavaScript in its own directory and
needs no build step. None of them loads a CDN, an external font, or a remote
script, so every page works with the network unavailable.
`;
};

const readme = (input: TemplateInput, template: TemplateId): string => `# ${input.name}

Generated by [uvp](https://github.com/Antruly/uvp) from the \`${template}\` template.
This is an ordinary CMake project that links against
[libuvcpp](https://github.com/Antruly/libuvcpp) ${LIBUVCPP_BASELINE} or newer; you
do not need uvp to build or run it.

## Build

\`\`\`bash
cmake -S . -B build -DCMAKE_BUILD_TYPE=Debug
cmake --build build
\`\`\`

If libuvcpp is not in a standard prefix:

\`\`\`bash
cmake -S . -B build -DCMAKE_PREFIX_PATH=/path/to/libuvcpp
\`\`\`

## Run

Run from the project root — a relative path in \`src/main.cpp\` (the static
document root, for instance) is resolved against the working directory, not the
binary's location:

\`\`\`bash
./build/${input.name}
\`\`\`

${portNote(template, input)}
${tlsReadme(input)}${databaseReadme(input)}${redisReadme(input)}${httpClientReadme(input)}${wsClientReadme(input)}${socks5Readme(input)}${httpProxyReadme(input)}${netEchoReadme(input)}${ormCrudReadme(input)}${compressionReadme(input)}${template === "capi-service" ? capiReadme(input) : ""}${template === "http3-service" ? http3Readme(input) : ""}${frontendReadme(template, input)}
## Verify

\`\`\`bash
uvp verify ${input.name} --port ${String(input.port)}
\`\`\`
`;

/**
 * Renders one template into files.
 *
 * Callers must refuse the combinations whose output could not serve what it
 * writes before calling this: a skin on `http3-service`, whose generated source
 * registers no document root. Rendering is not the refusal point — the service
 * and the CLI are — so calling this directly with such a combination produces
 * the files and a README that claims more than the source does.
 */
export const renderTemplate = (
  template: TemplateId,
  input: TemplateInput,
): readonly GeneratedFile[] => {
  // Resolved once, here, so every fragment and the manifest see the same set in
  // the same order. `selectedModules` is the reader for the fragments; this is
  // the writer of the input they read.
  const modules = resolveModules(input.modules ?? defaultModules(template));
  const selection = resolveFrontendSelection(input.frontends ?? []);
  const frontends = selection.pages;
  // The layout is resolved once, here, for the same reason the module list is:
  // every fragment, the manifest, and the file writer have to see one answer.
  const layout: UvpModuleLayout = isUvpModuleLayout(input.layout) ? input.layout : "single";
  const assignments = input.moduleFiles ?? [];
  const composed: TemplateInput = {
    ...input,
    modules,
    frontends,
    layout,
    resolvedModuleFiles: layout === "split" ? resolveModuleFiles(modules, assignments) : {},
    ...(selection.app === undefined ? {} : { frontendApp: selection.app }),
  };
  const files: GeneratedFile[] = [
    { path: "CMakeLists.txt", content: cmakeLists(composed) },
    { path: "src/main.cpp", content: MAIN_BY_TEMPLATE[template](composed) },
    { path: "uvp.json", content: manifest(composed, template) },
    { path: "README.md", content: readme(composed, template) },
    {
      path: ".gitignore",
      // A database-backed workspace has a database in it, and a SQLite database
      // is several files beside the one named in the connection string. Ignored
      // because it is where the *running* service writes, not source — the same
      // reason the build directory is.
      content:
        "build/\ncompile_commands.json\n" +
        (composed.features.includes("db") ? "*.db\n*.db-journal\n*.db-wal\n*.db-shm\n" : ""),
    },
  ];
  // A split workspace adds one header and one source per module, at the paths
  // the manifest records. They are pushed before the asset loop so a module
  // with an asset still owns only that asset path in the `public/` tree.
  for (const module of splitModules(composed)) {
    const file = composed.resolvedModuleFiles?.[module];
    if (file === undefined) continue;
    files.push({ path: file.header, content: moduleHeader(composed, module) });
    files.push({ path: file.source, content: moduleUnit(composed, module) });
  }
  // The templates that bring their own page each own one asset path; a selected
  // `static-console` replaces it, because the console is the page that drives
  // the routes the workspace actually serves. A selected skin replaces the
  // `static-files` placeholder for the same reason: the placeholder has no
  // function the selector does not have, and leaving it would hide the skins.
  if (template === "static-files") {
    files.push({
      path: "public/index.html",
      content:
        frontends.length === 0
          ? `<!doctype html>\n<title>${composed.name}</title>\n<h1>${composed.name}</h1>\n`
          : frontendSelector(frontends, composed.name),
    });
  }
  for (const module of modules) {
    if (UVP_MODULE_DEFINITIONS[module].assets.includes("public/index.html")) {
      const at = files.findIndex((file) => file.path === "public/index.html");
      const asset = { path: "public/index.html", content: websocketTestConsole(composed) };
      if (at === -1) files.push(asset);
      else files[at] = asset;
    }
  }
  if (frontends.length > 0) {
    // A page that already owns `/` — the console or the selector pushed above —
    // is not replaced; the console links the skins itself. Otherwise the
    // selector is the document at `/`, so every skin is reachable from the
    // served root rather than only by a URL a reader had to be told.
    if (!files.some((file) => file.path === "public/index.html")) {
      files.push({
        path: "public/index.html",
        content: frontendSelector(frontends, composed.name),
      });
    }
    for (const frontend of frontends) {
      files.push(...frontendFiles(frontend, composed.name));
    }
  }
  if (selection.app !== undefined) {
    files.push(...frontendAppFiles(selection.app, composed.name));
  }
  return files;
};

// A second manifest reader used to live here, parsing the port out of the text
// `manifest()` had just written. It is gone: `readWorkspaceManifest` in
// workspaceManifest.ts reads a manifest from disk and validates every field, and
// two readers that agree today are two readers that will disagree later.
