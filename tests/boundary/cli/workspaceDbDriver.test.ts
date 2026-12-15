import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { afterEach, describe, expect, it } from "vitest";

/**
 * `--db-driver` as a process: the flag reaches the manifest, the generated
 * source, and the run-time refusal paths before a service is spawned.
 */
const exec = promisify(execFile);
const REPOSITORY = path.resolve(import.meta.dirname, "..", "..", "..");
const UVP = path.join(REPOSITORY, "scripts", "uvp.mjs");
const TIMEOUT_MS = 30_000;
const roots: string[] = [];

afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

const temporaryRoot = async (): Promise<string> => {
  const root = await mkdtemp(path.join(tmpdir(), "uvp-db-driver-"));
  roots.push(root);
  return root;
};

const run = async (
  args: readonly string[],
  env: Record<string, string | undefined> = {},
): Promise<{ code: number; stdout: string; stderr: string }> => {
  const merged: Record<string, string | undefined> = { ...process.env, ...env };
  try {
    const { stdout, stderr } = await exec(process.execPath, [UVP, ...args], {
      env: merged as NodeJS.ProcessEnv,
      timeout: TIMEOUT_MS,
      maxBuffer: 1024 * 1024,
    });
    return { code: 0, stdout, stderr };
  } catch (error) {
    const failure = error as { code?: number; stdout?: string; stderr?: string };
    return {
      code: typeof failure.code === "number" ? failure.code : 1,
      stdout: failure.stdout ?? "",
      stderr: failure.stderr ?? "",
    };
  }
};

const init = async (root: string, extra: readonly string[]) =>
  await run([
    "init",
    root,
    "--name",
    "svc",
    "--template",
    "rest-api",
    "--features",
    "db",
    ...extra,
    "--json",
  ]);

describe("uvp init --db-driver records and renders the selection", () => {
  it("records db_driver in uvp.json and enforces it in generated source", async () => {
    const root = await temporaryRoot();
    const result = await init(root, ["--db-driver", "mysql"]);
    expect(result.code, result.stderr + result.stdout).toBe(0);
    const manifest = JSON.parse(await readFile(path.join(root, "uvp.json"), "utf8")) as Record<
      string,
      unknown
    >;
    expect(manifest["db_driver"]).toBe("mysql");
    expect(manifest["features"]).toEqual(["db"]);
    const source = await readFile(path.join(root, "src", "main.cpp"), "utf8");
    expect(source).toContain("db_driver mismatch: workspace declares");
    expect(source).toContain('std::cout << "database driver: " << declared');
    expect(source).toContain("UVCPP_DB_MYSQL_LIBRARY");
    expect(source).toContain("WHERE id = ?");
    expect(source).not.toContain("WHERE id = $1");
  });

  it("uses PostgreSQL $n placeholders when db_driver is postgres", async () => {
    const root = await temporaryRoot();
    const result = await init(root, ["--db-driver", "postgres"]);
    expect(result.code, result.stderr + result.stdout).toBe(0);
    const source = await readFile(path.join(root, "src", "main.cpp"), "utf8");
    expect(source).toContain("WHERE id = $1");
    expect(source).toContain("VALUES ($1, $2)");
    expect(source).toContain("UVCPP_DB_PGSQL_LIBRARY");
  });
});

describe("uvp --db-driver refuses inconsistent input before spawning", () => {
  it("refuses --db-driver without the db feature", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--db-driver",
      "mysql",
      "--json",
    ]);
    expect(result.code).not.toBe(0);
    const text = result.stderr + result.stdout;
    expect(text).toContain("--db-driver");
    expect(text).toContain("db feature");
  });

  it("refuses an unknown driver and lists the accepted ones", async () => {
    const root = await temporaryRoot();
    const result = await init(root, ["--db-driver", "oraclee"]);
    expect(result.code).not.toBe(0);
    const text = result.stderr + result.stdout;
    expect(text).toContain("db_driver");
    expect(text).toContain("postgres");
    expect(text).toContain("sqlite");
  });

  it("rejects a mismatched URL before starting the service", async () => {
    const root = await temporaryRoot();
    const made = await init(root, ["--db-driver", "mysql", "--port", "8091"]);
    expect(made.code, made.stderr + made.stdout).toBe(0);
    const outcome = await run(
      [
        "run",
        root,
        "--port",
        "8091",
        "--env",
        "UVP_DATABASE_URL=postgres://u:p@127.0.0.1/db",
        "--json",
      ],
      { UVP_DATABASE_URL: undefined },
    );
    expect(outcome.code).not.toBe(0);
    const text = outcome.stderr + outcome.stdout;
    expect(text).toContain("mysql");
    expect(text).toContain("postgres");
    expect(text).toContain("not started");
  });

  it("refuses a non-SQLite driver with no URL instead of falling back to SQLite", async () => {
    const root = await temporaryRoot();
    const made = await init(root, ["--db-driver", "postgres"]);
    expect(made.code).toBe(0);
    const outcome = await run(["run", root, "--json"], { UVP_DATABASE_URL: undefined });
    expect(outcome.code).not.toBe(0);
    const text = outcome.stderr + outcome.stdout;
    expect(text).toContain("postgres");
    expect(text).toContain("sqlite");
  });

  it("reports db_driver_missing with the bad explicit library path", async () => {
    const root = await temporaryRoot();
    const made = await init(root, ["--db-driver", "mysql"]);
    expect(made.code).toBe(0);
    const outcome = await run(
      ["run", root, "--env", "UVP_DATABASE_URL=mysql://u:p@127.0.0.1/db", "--json"],
      { UVCPP_DB_MYSQL_LIBRARY: "/definitely/not/here/libmariadb.so", UVP_DATABASE_URL: undefined },
    );
    expect(outcome.code).not.toBe(0);
    const text = outcome.stderr + outcome.stdout;
    expect(text).toContain("db_driver_missing");
    expect(text).toContain("/definitely/not/here/libmariadb.so");
  });
});
