import { execFile, execFileSync, spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { EXIT_OK } from "../../src/cli/exitCodes.js";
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
import { EXE } from "../../src/toolchains/host.js";

/**
 * The Redis cache module on a real libuvcpp service and a real Redis server.
 *
 * The module's purpose is a wire-level guarantee: POST stores a value, GET
 * reads it, and a missing key is a 404 rather than an invented empty string.
 * That needs a Redis server, so this lane starts an ephemeral one on its own
 * port. When `redis-server` is not installed the whole file skips with a named
 * reason; a host without Redis has not observed a Redis failure.
 *
 * The service starts before the asynchronous Redis connection is ready. The
 * POST retry loop is deliberate: a 503 in that window is the module's honest
 * answer, and turning it into a pass or an immediate failure would both hide
 * which state the service was in.
 */

const SERVICE_PORT = 8130;
const REDIS_PORT = 19320;

const hasRedisServer = (() => {
  try {
    execFileSync("redis-server", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

let redis: ChildProcess | undefined;

const sleep = async (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const bodyText = (result: Record<string, unknown>): string => {
  const body = result["body"];
  if (typeof body !== "object" || body === null) return "";
  const text = (body as { readonly text?: unknown }).text;
  return typeof text === "string" ? text : "";
};

describe.skipIf(realLibuvcpp === undefined || !hasRedisServer)(
  realLibuvcpp === undefined
    ? `the Redis cache module — skipped: ${skipReason}`
    : !hasRedisServer
      ? "the Redis cache module — skipped: redis-server is not installed"
      : `the Redis cache module, on real CMake, libuvcpp ${realLibuvcpp.version}, and local Redis`,
  () => {
    beforeAll(async () => {
      redis = spawn(
        "redis-server",
        ["--port", String(REDIS_PORT), "--save", "", "--appendonly", "no"],
        { stdio: "ignore" },
      );
      // redis-cli's PING is the readiness question the server itself answers;
      // a TCP connection alone is not enough to accept commands.
      const ping = promisify(execFile);
      for (let attempt = 0; attempt < 50; attempt += 1) {
        try {
          await ping("redis-cli", ["-p", String(REDIS_PORT), "ping"]);
          return;
        } catch {
          await sleep(100);
        }
      }
    });

    afterAll(() => {
      redis?.kill("SIGTERM");
      cleanup();
    });

    it("stores, reads, and reports a missing key", async () => {
      const root = join(scratch(), "redis-cache");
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
        "redis",
        "--modules",
        "redis-cache",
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

      const service = await startService(workspace);
      try {
        const url = `http://127.0.0.1:${String(SERVICE_PORT)}/cache/demo`;
        let stored: Record<string, unknown> | undefined;
        for (let attempt = 0; attempt < 30; attempt += 1) {
          const response = await runCli(["http", "POST", url, "--data", "hello", "--json"]);
          expect(response.exit, response.stderr).toBe(EXIT_OK);
          const result = resultOrThrow(response);
          if (result["status"] === 201) {
            stored = result;
            break;
          }
          expect(result["status"]).toBe(503);
          await sleep(100);
        }
        expect(stored?.["status"], "Redis never accepted a SET").toBe(201);

        const read = resultOrThrow(await runCli(["http", url, "--json"]));
        expect(read["status"]).toBe(200);
        expect(bodyText(read)).toBe("hello");

        const missing = resultOrThrow(await runCli(["http", `${url}-missing`, "--json"]));
        expect(missing["status"]).toBe(404);
      } finally {
        await service.stop();
      }
    }, 120_000);
  },
);
