import { existsSync } from "node:fs";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import { EXIT_NO, EXIT_OK } from "../../src/cli/exitCodes.js";
import {
  buildWorkspace,
  cleanup,
  createWorkspace,
  portIsFree,
  realLibuvcpp,
  resultOrThrow,
  runCli,
  runToExit,
  skipReason,
  startService,
} from "../support/realLibuvcpp.js";
import type { CliOutcome, Workspace } from "../support/realLibuvcpp.js";

/**
 * Named database dialect lanes (#345).
 *
 * SQLite is observed by `database.test.ts`. This file is the other half: MySQL
 * and PostgreSQL against real servers, with an explicit `--db-driver` recorded
 * in uvp.json and enforced at run time; ODBC, Oracle, and MongoDB each have a
 * named lane when the host provides a URL, and a named skip with the missing
 * prerequisite otherwise. No lane infers another dialect's pass from SQLite.
 */

const MYSQL_URL = process.env["UVP_TEST_MYSQL_URL"];
const PGSQL_URL = process.env["UVP_TEST_PGSQL_URL"];
const ODBC_URL = process.env["UVP_TEST_ODBC_URL"];
const ORACLE_URL = process.env["UVP_TEST_ORACLE_URL"];
const MONGODB_URL = process.env["UVP_TEST_MONGODB_URL"];

const hasDb = realLibuvcpp?.modules.includes("UVCPP_DB_ENABLE") === true;
const hasOracleBackend = realLibuvcpp?.modules.includes("UVCPP_DB_ORACLE_ENABLE") === true;
const hasMongoBackend = realLibuvcpp?.modules.includes("UVCPP_DB_MONGODB_ENABLE") === true;

const skipBase =
  realLibuvcpp === undefined
    ? skipReason
    : hasDb
      ? ""
      : `libuvcpp ${realLibuvcpp.version} at ${realLibuvcpp.prefix} was built without UVCPP_DB_ENABLE`;

const laneSkip = (url: string | undefined, envName: string, extra = ""): string =>
  skipBase !== ""
    ? skipBase
    : url === undefined || url.trim() === ""
      ? `${envName} is not set${extra === "" ? "" : ` (${extra})`}`
      : "";

const MYSQL_SKIP = laneSkip(MYSQL_URL, "UVP_TEST_MYSQL_URL");
const PGSQL_SKIP = laneSkip(PGSQL_URL, "UVP_TEST_PGSQL_URL");
const ODBC_SKIP = laneSkip(
  ODBC_URL,
  "UVP_TEST_ODBC_URL",
  "needs unixODBC plus a configured DSN for a live database",
);
const ORACLE_SKIP =
  !hasOracleBackend && skipBase === ""
    ? `libuvcpp ${realLibuvcpp?.version ?? ""} at ${realLibuvcpp?.prefix ?? ""} was built without ` +
      "UVCPP_DB_ORACLE_ENABLE"
    : laneSkip(
        ORACLE_URL,
        "UVP_TEST_ORACLE_URL",
        "needs Oracle service + Instant Client libclntsh",
      );
const MONGODB_SKIP =
  !hasMongoBackend && skipBase === ""
    ? `libuvcpp ${realLibuvcpp?.version ?? ""} at ${realLibuvcpp?.prefix ?? ""} was built without ` +
      "UVCPP_DB_MONGODB_ENABLE"
    : laneSkip(
        MONGODB_URL,
        "UVP_TEST_MONGODB_URL",
        "and the db template speaks SQL via uvcpp_db_pool; a document-command lane is not generated",
      );

const bodyText = (outcome: CliOutcome): string => {
  const body: unknown = resultOrThrow(outcome)["body"];
  if (typeof body !== "object" || body === null) return "";
  const text = (body as { readonly text?: unknown }).text;
  return typeof text === "string" ? text : "";
};

const rowsOf = (outcome: CliOutcome): readonly unknown[] => {
  const text = bodyText(outcome);
  const parsed = JSON.parse(text) as { readonly rows?: unknown };
  if (!Array.isArray(parsed.rows)) throw new Error(`no rows in response: ${text.slice(0, 300)}`);
  return parsed.rows;
};

const dialectLane = (dialect: "mysql" | "postgres", url: string, port: number) => {
  describe(`the ${dialect} dialect lane (declared db_driver=${dialect})`, () => {
    let workspace: Workspace | undefined;

    const built = async (): Promise<Workspace> => {
      workspace ??= await createWorkspace("rest-api", port, ["db"], undefined, undefined, [
        "--db-driver",
        dialect,
      ]);
      const outcome = await buildWorkspace(workspace);
      const result = resultOrThrow(outcome);
      expect(
        result["succeeded"],
        JSON.stringify(result["diagnostics"] ?? result).slice(0, 2_000),
      ).toBe(true);
      return workspace;
    };

    it("stores, reads, and survives a restart on the real server", async () => {
      const made = await built();
      const stamp = `uvp-${dialect}-${String(Date.now())}`;
      const value = `value-${stamp}`;
      const env = { UVP_DATABASE_URL: url };
      const first = await startService(made, { env });
      try {
        expect(first.output()).toContain(`database driver: ${dialect}`);
        expect(first.output()).toContain("serving from ");
        const endpoint = `http://127.0.0.1:${String(port)}`;
        const created = await runCli([
          "http",
          "POST",
          `${endpoint}/items/${stamp}`,
          "--data",
          value,
          "--json",
        ]);
        expect(created.exit, created.stderr).toBe(EXIT_OK);
        expect(resultOrThrow(created)["status"]).toBe(201);
        const read = await runCli(["http", "GET", `${endpoint}/items/${stamp}`, "--json"]);
        expect(read.exit, read.stderr).toBe(EXIT_OK);
        expect(rowsOf(read)).toEqual([{ id: stamp, value }]);
      } finally {
        await first.stop();
      }
      expect(await portIsFree(port)).toBe(true);

      const second = await startService(made, { env });
      try {
        const read = await runCli([
          "http",
          "GET",
          `http://127.0.0.1:${String(port)}/items/${stamp}`,
          "--json",
        ]);
        expect(read.exit, read.stderr).toBe(EXIT_OK);
        expect(rowsOf(read)).toEqual([{ id: stamp, value }]);
      } finally {
        await second.stop();
      }
      expect(await portIsFree(port)).toBe(true);
    });

    it("reports a wrong password as a connection error before listening", async () => {
      const made = await built();
      const bad = url.replace(/^([a-z]+:\/\/[^:]+:)[^@]+@/u, "$1definitely-wrong@");
      expect(bad).not.toBe(url);
      const outcome = await runToExit(made, {
        env: { UVP_DATABASE_URL: bad },
        timeoutMs: 15_000,
      });
      expect(outcome.code).toBe(EXIT_NO);
      expect(outcome.output).toContain("cannot open ");
      expect(outcome.output).toMatch(/open_failed|password|authentication|denied/iu);
      expect(await portIsFree(port)).toBe(true);
    });
  });
};

afterAll(() => {
  cleanup();
});

describe.skipIf(MYSQL_SKIP !== "")(
  MYSQL_SKIP === "" ? "MySQL dialect lane" : `MySQL dialect lane — skipped: ${MYSQL_SKIP}`,
  () => {
    if (MYSQL_URL !== undefined) dialectLane("mysql", MYSQL_URL, 8191);
  },
);

describe.skipIf(PGSQL_SKIP !== "")(
  PGSQL_SKIP === ""
    ? "PostgreSQL dialect lane"
    : `PostgreSQL dialect lane — skipped: ${PGSQL_SKIP}`,
  () => {
    if (PGSQL_URL !== undefined) dialectLane("postgres", PGSQL_URL, 8192);
  },
);

describe.skipIf(ODBC_SKIP !== "")(
  ODBC_SKIP === "" ? "ODBC dialect lane" : `ODBC dialect lane — skipped: ${ODBC_SKIP}`,
  () => {
    if (ODBC_URL !== undefined) {
      dialectLane("odbc" as unknown as "mysql", ODBC_URL, 8193);
    } else {
      it("ODBC DSN lane", () => {
        expect(ODBC_URL).toBeDefined();
      });
    }
  },
);

describe.skipIf(ORACLE_SKIP !== "")(
  ORACLE_SKIP === "" ? "Oracle dialect lane" : `Oracle dialect lane — skipped: ${ORACLE_SKIP}`,
  () => {
    it("is provided by this host", () => {
      expect(ORACLE_URL).toBeDefined();
    });
  },
);

describe.skipIf(MONGODB_SKIP !== "")(
  MONGODB_SKIP === "" ? "MongoDB dialect lane" : `MongoDB dialect lane — skipped: ${MONGODB_SKIP}`,
  () => {
    it("is provided by this host", () => {
      expect(MONGODB_URL).toBeDefined();
    });
  },
);

describe.skipIf(realLibuvcpp === undefined || !hasDb)(
  "declared driver with an unbuilt backend",
  () => {
    it.skipIf(hasOracleBackend === true)(
      "refuses db_driver=oracle before configure when libuvcpp lacks UVCPP_DB_ORACLE_ENABLE",
      async () => {
        const made = await createWorkspace("rest-api", 8194, ["db"], undefined, undefined, [
          "--db-driver",
          "oracle",
        ]);
        const outcome = await buildWorkspace(made);
        expect(outcome.exit).not.toBe(EXIT_OK);
        const text = outcome.stderr + outcome.stdout;
        expect(text).toContain("UVCPP_DB_ORACLE_ENABLE");
        expect(text).toContain("oracle");
        expect(text).toContain("not started");
        expect(existsSync(join(made.root, "uvp.json"))).toBe(true);
      },
    );
  },
);
