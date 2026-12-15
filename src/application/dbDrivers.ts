import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Database driver preflight.
 *
 * libuvcpp's database layer can be built with `UVCPP_DB_RUNTIME_LOAD=ON`, which
 * means the client libraries (libmysqlclient, libpq, unixODBC, libclntsh,
 * libmongoc/libbson) are not bundled: they are loaded with dlopen/LoadLibrary
 * when a connection is opened. A generated workspace therefore compiles with
 * only libuvcpp installed, but cannot run a non-SQLite URL until the host has
 * the matching shared library.
 *
 * uvp checks this before starting a workspace instead of letting the service
 * print a runtime error after the port is already expected to answer. An
 * explicit `UVCPP_DB_*_LIBRARY` environment variable is honoured first, because
 * libuvcpp itself honours it; a missing path fails the preflight with the path
 * the user supplied. Otherwise the usual loader locations are probed. When the
 * library is absent the run is refused with install guidance rather than a
 * misleading "connection failed".
 */

export type DbScheme = "sqlite" | "mysql" | "postgres" | "odbc" | "oracle" | "mongodb";

/** Every driver name a workspace may declare. */
export const DB_DRIVERS = [
  "sqlite",
  "mysql",
  "postgres",
  "odbc",
  "oracle",
  "mongodb",
] as const satisfies readonly DbScheme[];

/** Whether a raw string names a driver this uvp knows. */
export const isDbScheme = (value: unknown): value is DbScheme =>
  typeof value === "string" &&
  (DB_DRIVERS as readonly string[]).includes(
    value.trim().toLowerCase() === "postgresql" ? "postgres" : value.trim().toLowerCase(),
  );

/** The `UVCPP_DB_*_ENABLE` config symbol a libuvcpp build must define for a driver. */
export const dbDriverConfigSymbol = (scheme: DbScheme): string => {
  switch (scheme) {
    case "sqlite":
      return "UVCPP_DB_SQLITE_ENABLE";
    case "mysql":
      return "UVCPP_DB_MYSQL_ENABLE";
    case "postgres":
      return "UVCPP_DB_PGSQL_ENABLE";
    case "odbc":
      return "UVCPP_DB_ODBC_ENABLE";
    case "oracle":
      return "UVCPP_DB_ORACLE_ENABLE";
    case "mongodb":
      return "UVCPP_DB_MONGODB_ENABLE";
  }
};

/** The CMake option that turns a driver backend on when building libuvcpp. */
export const dbDriverCmakeOption = (scheme: DbScheme): string => {
  switch (scheme) {
    case "sqlite":
      return "UVCPP_ENABLE_DB_SQLITE";
    case "mysql":
      return "UVCPP_ENABLE_DB_MYSQL";
    case "postgres":
      return "UVCPP_ENABLE_DB_PGSQL";
    case "odbc":
      return "UVCPP_ENABLE_DB_ODBC";
    case "oracle":
      return "UVCPP_ENABLE_DB_ORACLE";
    case "mongodb":
      return "UVCPP_ENABLE_DB_MONGODB";
  }
};

export type DbDriverSelection =
  | { readonly ok: true; readonly scheme: DbScheme }
  | { readonly ok: false; readonly scheme?: DbScheme; readonly message: string };

/**
 * Whether the declared driver agrees with the connection string the service
 * will be given.
 *
 * A workspace that declares `mysql` and is started with `postgres://` would pass
 * the client-library preflight (libpq is present) and then run the MySQL template
 * against PostgreSQL — or silently use SQLite when the URL is unset. Both are
 * refused here, before any process starts, with both names in the message.
 */
export const checkDeclaredDbDriver = (
  declared: DbScheme | undefined,
  url: string | undefined,
): DbDriverSelection => {
  if (declared === undefined) {
    if (url === undefined || url.trim() === "") return { ok: true, scheme: "sqlite" };
    return { ok: true, scheme: dbSchemeOf(url) ?? "sqlite" };
  }
  const trimmed = (url ?? "").trim();
  if (trimmed === "") {
    if (declared === "sqlite") return { ok: true, scheme: "sqlite" };
    return {
      ok: false,
      scheme: "sqlite",
      message:
        `The workspace declares db_driver ${declared}, but UVP_DATABASE_URL is not set, so it ` +
        "would fall back to sqlite.",
    };
  }
  const scheme = dbSchemeOf(trimmed);
  if (scheme === undefined) {
    return {
      ok: false,
      message: "UVP_DATABASE_URL is not a recognised database URL.",
    };
  }
  if (scheme !== declared) {
    return {
      ok: false,
      scheme,
      message: `The workspace declares db_driver ${declared}, but UVP_DATABASE_URL selects ${scheme}.`,
    };
  }
  return { ok: true, scheme };
};

export interface DbDriverSpec {
  readonly scheme: DbScheme;
  readonly envVars: readonly string[];
  readonly libraryNames: readonly string[];
  readonly installHint: string;
}

export interface DbDriverCheck {
  readonly ok: boolean;
  readonly scheme: DbScheme;
  readonly source: "sqlite" | "env" | "system" | "missing";
  readonly envVar?: string;
  readonly library?: string;
  readonly message?: string;
  readonly action?: string;
}

const SPECS: Readonly<Record<Exclude<DbScheme, "sqlite">, DbDriverSpec>> = {
  mysql: {
    scheme: "mysql",
    envVars: ["UVCPP_DB_MYSQL_LIBRARY"],
    libraryNames: [
      "libmysqlclient.so",
      "libmariadb.so",
      "libmysqlclient.dylib",
      "libmariadb.dylib",
      "libmysql.dll",
      "libmariadb.dll",
    ],
    installHint:
      "Install a MySQL/MariaDB client library (Debian/Ubuntu: libmariadb3 or default-libmysqlclient-dev; " +
      "macOS: brew install mariadb-connector-c; Windows: install the MySQL/MariaDB client), or set " +
      "UVCPP_DB_MYSQL_LIBRARY to its full path.",
  },
  postgres: {
    scheme: "postgres",
    envVars: ["UVCPP_DB_PGSQL_LIBRARY"],
    libraryNames: ["libpq.so", "libpq.dylib", "libpq.dll"],
    installHint:
      "Install PostgreSQL's client library (Debian/Ubuntu: libpq5; macOS: brew install libpq; " +
      "Windows: install PostgreSQL or libpq), or set UVCPP_DB_PGSQL_LIBRARY to libpq's full path.",
  },
  odbc: {
    scheme: "odbc",
    envVars: ["UVCPP_DB_ODBC_LIBRARY"],
    libraryNames: ["libodbc.so", "libodbc.dylib", "odbc32.dll"],
    installHint:
      "Install unixODBC (Debian/Ubuntu: unixodbc; macOS: brew install unixodbc) and the driver for " +
      "your DSN, or set UVCPP_DB_ODBC_LIBRARY to the ODBC driver manager's full path.",
  },
  oracle: {
    scheme: "oracle",
    envVars: ["UVCPP_DB_ORACLE_LIBRARY"],
    libraryNames: ["libclntsh.so", "libclntsh.dylib", "oci.dll"],
    installHint:
      "Install Oracle Instant Client and put its directory on the loader path, or set " +
      "UVCPP_DB_ORACLE_LIBRARY to libclntsh's full path. Oracle is not available in the default " +
      "libuvcpp builds.",
  },
  mongodb: {
    scheme: "mongodb",
    envVars: ["UVCPP_DB_MONGOC_LIBRARY", "UVCPP_DB_BSON_LIBRARY"],
    libraryNames: [
      "libmongoc-1.0.so",
      "libbson-1.0.so",
      "libmongoc-1.0.dylib",
      "libbson-1.0.dylib",
      "mongoc-1.0.dll",
      "bson-1.0.dll",
    ],
    installHint:
      "Install mongo-c-driver (Debian/Ubuntu: libmongoc-1.0-0 and libbson-1.0-0; macOS: brew install " +
      "mongo-c-driver), or set UVCPP_DB_MONGOC_LIBRARY and UVCPP_DB_BSON_LIBRARY to their full paths.",
  },
};

/** The scheme a connection string names, or `undefined` when it cannot be read. */
export const dbSchemeOf = (url: string): DbScheme | undefined => {
  const trimmed = url.trim();
  const colon = trimmed.indexOf(":");
  if (colon <= 0) return undefined;
  const raw = trimmed.slice(0, colon).toLowerCase();
  if (raw === "postgresql") return "postgres";
  if (
    raw === "sqlite" ||
    raw === "mysql" ||
    raw === "postgres" ||
    raw === "odbc" ||
    raw === "oracle" ||
    raw === "mongodb"
  ) {
    return raw;
  }
  return undefined;
};

const libraryCandidatesFor = (spec: DbDriverSpec): readonly string[] => {
  const platform = process.platform;
  if (platform === "win32") return spec.libraryNames.filter((name) => name.endsWith(".dll"));
  if (platform === "darwin")
    return spec.libraryNames.filter((name) => name.endsWith(".dylib") || name.endsWith(".so"));
  return spec.libraryNames.filter((name) => name.endsWith(".so"));
};

const libraryPathDirs = (env: NodeJS.ProcessEnv): readonly string[] => {
  const dirs: string[] = [];
  for (const key of ["LD_LIBRARY_PATH", "DYLD_LIBRARY_PATH", "PATH"]) {
    const raw = env[key];
    if (raw === undefined) continue;
    for (const entry of raw.split(process.platform === "win32" ? ";" : ":")) {
      if (entry !== "") dirs.push(entry);
    }
  }
  if (process.platform === "linux") {
    dirs.push(
      "/usr/local/lib",
      "/usr/lib/x86_64-linux-gnu",
      "/usr/lib/aarch64-linux-gnu",
      "/usr/lib64",
      "/usr/lib",
      "/lib/x86_64-linux-gnu",
      "/lib/aarch64-linux-gnu",
      "/lib64",
      "/lib",
    );
  } else if (process.platform === "darwin") {
    dirs.push("/usr/local/lib", "/opt/homebrew/lib", "/opt/local/lib");
  }
  return dirs;
};

const systemLibraries = (
  candidates: readonly string[],
  env: NodeJS.ProcessEnv,
): readonly string[] => {
  const found = new Set<string>();
  for (const dir of libraryPathDirs(env)) {
    for (const name of candidates) {
      if (name.endsWith(".dll")) {
        if (existsSync(join(dir, name))) found.add(join(dir, name));
        continue;
      }
      if (existsSync(join(dir, name))) found.add(join(dir, name));
    }
  }
  if (process.platform === "linux" && found.size === 0) {
    try {
      const cache = execFileSync("ldconfig", ["-p"], { encoding: "utf8", timeout: 5_000 });
      for (const line of cache.split("\n")) {
        if (candidates.some((name) => line.includes(name))) {
          found.add(line.trim());
        }
      }
    } catch {
      // No ldconfig or it failed: the directory probe above is still the answer.
    }
  }
  return [...found];
};

/**
 * Check whether a non-SQLite connection string can be opened on this host.
 *
 * `env` is explicit so tests and callers can pass the environment the workspace
 * will actually inherit rather than depending on the process environment.
 */
export const resolveDbDriver = (
  url: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
): DbDriverCheck => {
  if (url === undefined || url.trim() === "") {
    return { ok: true, scheme: "sqlite", source: "sqlite" };
  }
  const scheme = dbSchemeOf(url);
  if (scheme === undefined) {
    return { ok: true, scheme: "sqlite", source: "sqlite" };
  }
  if (scheme === "sqlite") {
    return { ok: true, scheme, source: "sqlite" };
  }

  const spec = SPECS[scheme];
  for (const envVar of spec.envVars) {
    const value = env[envVar];
    if (value === undefined || value.trim() === "") continue;
    // An environment value with a path separator is a filesystem path and can be
    // checked immediately; a bare soname is left to the loader (that is what
    // libuvcpp itself does).
    if (/(?:[\\/]|^[A-Za-z]:)/.test(value) && !existsSync(value)) {
      return {
        ok: false,
        scheme,
        source: "missing",
        envVar,
        message: `${envVar} points to ${value}, but that file does not exist.`,
        action: `Fix ${envVar} so it names an existing shared library. ${spec.installHint}`,
      };
    }
    return { ok: true, scheme, source: "env", envVar, library: value };
  }

  // MongoDB needs two libraries; both must be visible.
  const candidates = libraryCandidatesFor(spec);
  const found = systemLibraries(candidates, env);
  if (scheme === "mongodb") {
    const hasMongoc = found.some((path) => /mongoc/i.test(path));
    const hasBson = found.some((path) => /bson/i.test(path));
    if (hasMongoc && hasBson)
      return { ok: true, scheme, source: "system", library: found.join(", ") };
    return {
      ok: false,
      scheme,
      source: "missing",
      message:
        `MongoDB requires both libmongoc and libbson, but this host has ` +
        `mongoc=${hasMongoc ? "found" : "missing"}, bson=${hasBson ? "found" : "missing"}.`,
      action: `${spec.installHint} Then re-run the workspace.`,
    };
  }

  if (found.length > 0) {
    const first = found[0];
    return first === undefined
      ? { ok: true, scheme, source: "system" }
      : { ok: true, scheme, source: "system", library: first };
  }
  return {
    ok: false,
    scheme,
    source: "missing",
    message:
      `The ${scheme} database driver library was not found. libuvcpp loads it at runtime ` +
      `and does not bundle it with the library.`,
    action: `${spec.installHint} Then re-run the workspace.`,
  };
};
