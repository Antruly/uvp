import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { EXIT_OK } from "../../src/cli/exitCodes.js";
import { EXE } from "../../src/toolchains/host.js";
import {
  buildWorkspace,
  cleanup,
  realLibuvcpp,
  resultOrThrow,
  runCli,
  scratch,
  skipReason,
  startService,
} from "../support/realLibuvcpp.js";
import type { Workspace } from "../support/realLibuvcpp.js";

/**
 * The ORM CRUD module against a real SQLite database.
 *
 * The module's point is that generated model code uses libuvcpp's ORM layer
 * against a real database: POST inserts a row and returns its generated id,
 * GET reads it back by primary key, and a missing id is a 404. libuvcpp 1.9.1
 * and 1.11.0 do not ship the ORM headers, so this lane skips by name there.
 */

const SERVICE_PORT = 8160;

const hasOrmHeader =
  realLibuvcpp !== undefined &&
  existsSync(join(realLibuvcpp.prefix, "include", "orm", "uvcpp_orm_model.h"));

const bodyText = (result: Record<string, unknown>): string => {
  const body = result["body"];
  if (typeof body !== "object" || body === null) return "";
  const text = (body as { readonly text?: unknown }).text;
  return typeof text === "string" ? text : "";
};

describe.skipIf(realLibuvcpp === undefined || !hasOrmHeader)(
  realLibuvcpp === undefined
    ? `the ORM CRUD module — skipped: ${skipReason}`
    : !hasOrmHeader
      ? `the ORM CRUD module — skipped: libuvcpp ${realLibuvcpp.version} does not ship orm/uvcpp_orm_model.h`
      : `the ORM CRUD module, on real CMake, libuvcpp ${realLibuvcpp.version}, and SQLite`,
  () => {
    afterAll(() => {
      cleanup();
    });

    it("inserts and reads a row by primary key", async () => {
      const root = join(scratch(), "orm-crud");
      const initialized = await runCli([
        "init",
        root,
        "--name",
        "svc",
        "--template",
        "hello-http",
        "--port",
        String(SERVICE_PORT),
        "--features",
        "db,orm",
        "--modules",
        "orm-crud",
        "--module-layout",
        "split",
        "--json",
      ]);
      expect(initialized.exit, initialized.stderr).toBe(EXIT_OK);
      const workspace: Workspace = {
        name: "svc",
        template: "hello-http",
        port: SERVICE_PORT,
        root,
        buildDir: join(root, "build"),
        binary: join(root, "build", "svc" + EXE),
      };
      const build = resultOrThrow(await buildWorkspace(workspace));
      expect(
        build["succeeded"],
        JSON.stringify(build["diagnostics"] ?? build).slice(0, 2_000),
      ).toBe(true);

      const service = await startService(workspace, {
        env: { UVP_DATABASE_URL: "sqlite://orm_test.db" },
      });
      try {
        const base = `http://127.0.0.1:${String(SERVICE_PORT)}`;
        const created = resultOrThrow(
          await runCli(["http", "POST", `${base}/orm/items`, "--data", "widget", "--json"]),
        );
        expect(created["status"]).toBe(201);
        const createdBody = bodyText(created);
        expect(createdBody).toContain('"id":');

        const read = resultOrThrow(await runCli(["http", `${base}/orm/items/1`, "--json"]));
        expect(read["status"]).toBe(200);
        expect(bodyText(read)).toContain('"name":"widget"');

        const missing = resultOrThrow(await runCli(["http", `${base}/orm/items/999`, "--json"]));
        expect(missing["status"]).toBe(404);
      } finally {
        await service.stop();
      }
    }, 120_000);
  },
);
