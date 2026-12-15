import { basename } from "node:path";

import {
  asBoolean,
  asList,
  asNumber,
  asString,
  flagError,
  parseCsv,
  requirePositional,
} from "../args.js";
import type { CommandSpec } from "../commandSpec.js";
import {
  UVP_MODULE_LAYOUTS,
  isUvpModuleLayout,
  type UvpModuleFileAssignment,
} from "../../domain/modules.js";
import { workspaceNameProblem } from "../../domain/workspaceName.js";

/**
 * `uvp init`.
 *
 * Named `init` rather than the contract's `uvp_workspace_create` because that is
 * the word everyone types, and the CLI's job is to accept the words people use.
 * The mapping is declared here, once, and the test that every contract has
 * exactly one command is what keeps the friendlier name from becoming a second,
 * quietly different tool.
 *
 * It writes files and starts nothing. A scaffold that also built would take a
 * minute to tell you it could not, and would have written the files anyway.
 */
export const initCommand: CommandSpec = {
  path: ["init"],
  tool: "uvp_workspace_create",
  summary: "Scaffold a buildable libuvcpp C++ project.",
  usage:
    "uvp init PATH --name NAME [--template TEMPLATE | --template-package ID@VERSION] " +
    "[--port PORT] [--features LIST] [--db-driver DRIVER] [--modules LIST] [--module-layout single|split] " +
    "[--module-file MODULE=PATH]... " +
    "[--event-payloads summary|verbatim] [--frontend ID|none] " +
    "[--frontends LIST] [--force] [--json]",
  positionals: [{ name: "PATH", description: "Directory to create the workspace in." }],
  flags: [
    { name: "name", type: "string", value: "NAME", description: "Project and CMake target name." },
    {
      name: "template",
      type: "string",
      value: "TEMPLATE",
      description:
        "hello-http, rest-api, websocket-echo, websocket-test, soap-service, static-files, " +
        "http3-service, or capi-service.",
    },
    {
      name: "template-package",
      type: "string",
      value: "ID@VERSION",
      description:
        "A stored template package to render instead of a built-in template, for example " +
        "acme-dashboard@1.0.0. Import one with `uvp template import`.",
    },
    {
      name: "port",
      type: "number",
      value: "PORT",
      description: "Default listen port for the service.",
    },
    {
      name: "features",
      type: "list",
      value: "LIST",
      description: "Comma-separated: tls, http2, http3, grpc, websocket, soap, db.",
    },
    {
      name: "db-driver",
      type: "string",
      value: "DRIVER",
      description:
        "Database driver the workspace is written for: sqlite, mysql, postgres, odbc, oracle, or " +
        "mongodb. Requires --features db; recorded in uvp.json as db_driver and enforced at run time.",
    },
    {
      name: "modules",
      type: "list",
      value: "LIST",
      description:
        "Comma-separated application modules: health, echo-log, evidence-log, websocket-echo, " +
        "static-console.",
    },
    {
      name: "module-layout",
      type: "string",
      value: "LAYOUT",
      description:
        "Where the application modules are written: single (the default, everything in " +
        "src/main.cpp) or split (one .h and .cpp per module).",
    },
    {
      name: "module-file",
      type: "list",
      value: "MODULE=PATH",
      description:
        "Write MODULE's source to PATH instead of its default, under src/ and ending in .cpp. " +
        "Repeatable. For a built-in template it also selects the module; for a template package " +
        "the module must already appear in the package's uvp.json module_files.",
    },
    {
      name: "event-payloads",
      type: "string",
      value: "POLICY",
      description: "What the evidence log keeps of a text message: summary (default) or verbatim.",
    },
    {
      name: "frontend",
      type: "string",
      value: "ID",
      description:
        "One frontend to generate: h5-minimal, h5-dashboard, h5-tech, vue3, react, svelte, or none.",
    },
    {
      name: "frontends",
      type: "list",
      value: "LIST",
      description:
        "Comma-separated frontend selections to generate together: static page sets " +
        "(h5-minimal, h5-dashboard, h5-tech) or one Node app (vue3, react, svelte); none means no frontend.",
    },
    {
      name: "force",
      type: "boolean",
      description: "Write into a directory that already contains files.",
    },
  ],
  notes: [
    "rest-api, websocket-echo, and websocket-test need a libuvcpp built with UVCPP_BUILD_WEBAPP=ON. Run",
    "`uvp doctor` first: init does not check, and the generated code turns a missing module into",
    "one readable compile error rather than a cascade of failures inside libuvcpp's headers.",
    "http3-service needs --features tls,http3, and holds them: HTTP/3 runs on QUIC, which has no",
    "cleartext mode, so a request for it without a certificate is refused rather than downgraded.",
    "capi-service is a C++ project that calls libuvcpp's C ABI (uvcpp_c_*); it needs --features capi",
    "and serves one C-ABI route, GET /hello.",
    "db is the one feature that changes what a template keeps: rest-api is written with libuvcpp's",
    "connection pool in place of its in-memory map, reading UVP_DATABASE_URL and defaulting to a",
    "SQLite file in the working directory. The other templates have no store to back, so there it",
    "is a build requirement and nothing more.",
    "--modules composes application code into the template: a health route, a bounded echo log, a",
    "WebSocket echo endpoint, a static console. websocket-test is those four by default; every",
    "other template composes none unless asked, and the code it already serves stays.",
    "websocket-echo needs --features websocket, static-console needs websocket-echo and echo-log,",
    "and a module whose route the template already serves is refused before anything is written.",
    "The selection is recorded in uvp.json when it differs from the template's default.",
    "evidence-log records HTTP requests and WebSocket messages; --event-payloads summary keeps a",
    "length and a hash of a text message rather than its body, and verbatim keeps the text. The",
    "policy is recorded in uvp.json and reported by GET /api/events, and is refused without",
    "evidence-log because it would describe a log the workspace does not have.",
    "--frontend h5-* writes one build-free static skin under public/<skin>/; --frontends writes",
    "several, and each is served at /<skin>/. The page at / lists them, except where the template's",
    "own page owns / (the static-files placeholder, or the websocket-test console, which links",
    "them). The skins use local assets only, and the selection is recorded in uvp.json.",
    "--frontend vue3|react|svelte writes a frontend/ project built by Vite. It is not part of uvp",
    "build and does not require Node to generate, build, or run the C++ workspace; build it with",
    "npm ci && npm run build in frontend/, and the service then serves frontend/dist at /. Until",
    "then / answers 503 with that instruction. One app per workspace, and it cannot be combined",
    "with static skins or with a template that already owns the document root.",
    "http3-service refuses a frontend: its generated source registers no static document root.",
    "--template-package renders a stored package's files instead of a built-in template's: the",
    "package's declared placeholders are substituted, its routes are reported, and uvp.json",
    "records the package id, version, and digest. Only one selector is used, so --template and",
    "--template-package are refused together. --features, --modules, --event-payloads, and",
    "--frontend/--frontends are refused with a package: the package's own source and",
    "requires.features say what it was written for.",
  ],
  input: (parsed) => {
    const path = requirePositional(parsed, 0, "a workspace path", "uvp init ./svc --name svc");
    const name = asString(parsed, "name");
    const template = asString(parsed, "template");
    const templatePackageFlag = asString(parsed, "template-package");
    if (template !== undefined && templatePackageFlag !== undefined) {
      flagError("--template and --template-package both name a selector; pass one of them.", {
        usage: "uvp init PATH --name NAME --template-package acme-dashboard@1.0.0",
      });
    }
    const templatePackage =
      templatePackageFlag === undefined ? undefined : templatePackageRef(templatePackageFlag);
    const port = asNumber(parsed, "port");
    const features = parseCsv(asList(parsed, "features"));
    const dbDriver = asString(parsed, "db-driver");
    // Not `parseCsv`: that helper drops repeats, and a module named twice is a
    // refusal the caller is owed, not a list to quietly tidy. Whether the flag
    // appeared at all is kept too, so `--modules ""` means "none" rather than
    // "the template's default" — that distinction is the contract's, and the
    // command's job is to pass the words through unchanged.
    const modules = asList(parsed, "modules").flatMap((entry) =>
      entry
        .split(",")
        .map((piece) => piece.trim())
        .filter((piece) => piece !== ""),
    );
    const modulesGiven = parsed.occurrences.some((occurrence) => occurrence.name === "modules");
    const eventPayloads = asString(parsed, "event-payloads");
    const moduleLayoutFlag = asString(parsed, "module-layout");
    if (moduleLayoutFlag !== undefined && !isUvpModuleLayout(moduleLayoutFlag)) {
      flagError(
        `--module-layout is "${moduleLayoutFlag}", not one of ${UVP_MODULE_LAYOUTS.join(", ")}.`,
        { usage: "uvp init PATH --name NAME --module-layout split" },
      );
    }
    const moduleFilesFlag = parsed.occurrences.some(
      (occurrence) => occurrence.name === "module-file",
    );
    const moduleFiles = asList(parsed, "module-file").map(parseModuleFileAssignment);
    if (moduleLayoutFlag === "single" && moduleFilesFlag) {
      flagError(
        "--module-layout single and --module-file ask for different layouts; --module-file " +
          "writes a module into its own file, which single does not.",
        { usage: "uvp init PATH --name NAME --module-file health=src/modules/health.cpp" },
      );
    }
    const moduleLayout: "single" | "split" =
      moduleLayoutFlag === undefined
        ? moduleFiles.length > 0
          ? "split"
          : "single"
        : moduleLayoutFlag;
    const force = asBoolean(parsed, "force");
    // `none` is a CLI word, not a skin: the contract's list names skins only,
    // and an explicit empty list means the same thing as omitting the flag. The
    // two flags are refused together rather than merged, because a caller who
    // typed both wanted a selection and would not be able to tell which one
    // won.
    const frontend = asString(parsed, "frontend");
    const frontendsFlag = parsed.occurrences.some((occurrence) => occurrence.name === "frontends");
    if (frontend !== undefined && frontendsFlag) {
      flagError("--frontend and --frontends both name a frontend selection; pass one of them.", {
        usage: "uvp init PATH --name NAME --frontend h5-tech",
      });
    }
    const frontendEntries = asList(parsed, "frontends").flatMap((entry) =>
      entry
        .split(",")
        .map((piece) => piece.trim())
        .filter((piece) => piece !== ""),
    );
    if (frontendEntries.includes("none") && frontendEntries.length > 1) {
      flagError(
        `--frontends names none together with ${frontendEntries
          .filter((entry) => entry !== "none")
          .join(", ")}; none means no frontend.`,
        { usage: "uvp init PATH --name NAME --frontends h5-tech,h5-dashboard" },
      );
    }
    const frontends =
      frontend !== undefined
        ? frontend === "none"
          ? []
          : [frontend]
        : frontendEntries.filter((entry) => entry !== "none");
    const frontendsGiven = frontend !== undefined || frontendsFlag;
    // `--name` is not optional in practice, but the contract has no default for
    // it. The name defaults to the directory's basename, which is what a caller
    // who typed only a path meant — read with `node:path` so that a Windows
    // path is a path on Windows rather than one string with backslashes in it.
    //
    // A derived name that cannot be a CMake target is refused here rather than
    // sent to the contract: the caller did not choose it, and the remedy that
    // works is on this command line (`--name`), not in a schema error.
    const derivedName = name === undefined ? defaultWorkspaceName(path) : undefined;
    if (derivedName !== undefined) {
      const problem = workspaceNameProblem(derivedName);
      if (problem !== undefined) {
        flagError(
          `Cannot derive a workspace name from "${path}": it yields "${derivedName}". ${problem}`,
          { usage: "uvp init PATH --name NAME", name: derivedName },
        );
      }
    }
    return {
      path,
      ...(derivedName === undefined ? { name } : { name: derivedName }),
      ...(template === undefined ? {} : { template }),
      ...(templatePackage === undefined ? {} : { template_package: templatePackage }),
      ...(port === undefined ? {} : { port }),
      ...(features.length === 0 ? {} : { features }),
      ...(dbDriver === undefined ? {} : { db_driver: dbDriver }),
      ...(modulesGiven ? { modules } : {}),
      ...(moduleLayout === "single" ? {} : { module_layout: moduleLayout }),
      ...(moduleFiles.length === 0 ? {} : { module_files: moduleFiles }),
      ...(eventPayloads === undefined ? {} : { event_payloads: eventPayloads }),
      ...(frontendsGiven ? { frontends } : {}),
      ...(force === undefined ? {} : { force }),
    };
  },
};

/**
 * Split `--module-file MODULE=PATH`.
 *
 * The split happens here rather than in the contract because the flag is one
 * word and the contract takes one object. A missing `=`, an empty half, or a
 * second `=` is a malformed flag and is refused with the accepted spelling;
 * whether the module exists, and whether the path is writable, is the
 * vocabulary's and the generator's question, where the answer names the module.
 */
const parseModuleFileAssignment = (value: string): UvpModuleFileAssignment => {
  const at = value.indexOf("=");
  if (at <= 0 || at === value.length - 1) {
    flagError(`--module-file takes MODULE=PATH, not "${value}".`, {
      usage: "uvp init PATH --name NAME --module-file health=src/modules/health.cpp",
    });
  }
  return { module: value.slice(0, at), source: value.slice(at + 1) };
};

/**
 * Split `--template-package ID@VERSION`.
 *
 * The split happens here rather than in the contract because the flag is one
 * word and the contract takes one object. A missing `@`, an empty half, or a
 * second `@` is a malformed flag and is refused with the accepted spelling;
 * whether the halves exist in the store, and whether the version is SemVer, is
 * the contract's and the store's question.
 */
const templatePackageRef = (value: string): { id: string; version: string } => {
  const at = value.indexOf("@");
  if (at <= 0 || at === value.length - 1 || value.indexOf("@", at + 1) !== -1) {
    flagError(`--template-package takes ID@VERSION, not "${value}".`, {
      usage: "uvp init PATH --name NAME --template-package acme-dashboard@1.0.0",
    });
  }
  return { id: value.slice(0, at), version: value.slice(at + 1) };
};

/**
 * The name a caller who typed only a path meant.
 *
 * `.`, `..`, and the root directory have no basename that can serve as a name,
 * so they take the same fallback the command always used. Everything else is
 * the platform's own basename; whether it is a usable name is the validator's
 * question, not this function's.
 */
const defaultWorkspaceName = (path: string): string => {
  const name = basename(path);
  return name === "" || name === "." || name === ".." ? "uvp-service" : name;
};
