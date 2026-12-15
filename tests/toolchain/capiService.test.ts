import { existsSync, readFileSync } from "node:fs";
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
 * The C ABI template on real CMake and libuvcpp.
 *
 * The generated project is C++ and calls the `uvcpp_c_*` C interface. This lane
 * builds it, starts the C-ABI server, and checks the JSON route; it skips by
 * name on a libuvcpp build without the C ABI.
 */

const SERVICE_PORT = 8180;

const hasCapi = (() => {
  if (realLibuvcpp === undefined) return false;
  if (!existsSync(join(realLibuvcpp.prefix, "include", "capi", "uvcpp_c.h"))) return false;
  const config = join(realLibuvcpp.prefix, "include", "uvcpp", "uvcpp_config.h");
  if (!existsSync(config)) return false;
  return /#\s*define\s+UVCPP_CAPI_ENABLE\s+1\b/.test(readFileSync(config, "utf8"));
})();

const bodyText = (result: Record<string, unknown>): string => {
  const body = result["body"];
  if (typeof body !== "object" || body === null) return "";
  const text = (body as { readonly text?: unknown }).text;
  return typeof text === "string" ? text : "";
};

describe.skipIf(realLibuvcpp === undefined || !hasCapi)(
  realLibuvcpp === undefined
    ? `the C ABI template — skipped: ${skipReason}`
    : !hasCapi
      ? `the C ABI template — skipped: libuvcpp ${realLibuvcpp.version} was not built with UVCPP_CAPI_ENABLE=1`
      : `the C ABI template, on real CMake, libuvcpp ${realLibuvcpp.version}`,
  () => {
    afterAll(() => {
      cleanup();
    });

    it("serves GET /hello through the C ABI", async () => {
      const root = join(scratch(), "capi-service");
      const initialized = await runCli([
        "init",
        root,
        "--name",
        "svc",
        "--template",
        "capi-service",
        "--port",
        String(SERVICE_PORT),
        "--features",
        "capi",
        "--json",
      ]);
      expect(initialized.exit, initialized.stderr).toBe(EXIT_OK);
      const workspace: Workspace = {
        name: "svc",
        template: "capi-service",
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
        const response = resultOrThrow(
          await runCli(["http", `http://127.0.0.1:${String(SERVICE_PORT)}/hello`, "--json"]),
        );
        expect(response["status"]).toBe(200);
        expect(bodyText(response)).toBe('{"message":"Hello, AI"}');
      } finally {
        await service.stop();
      }
    }, 120_000);
  },
);
