import { execFile, execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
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
 * Response compression with a real libuvcpp built with zlib.
 *
 * The generated app enables compression only when the workspace declares
 * `zlib` or `brotli`; this lane sends `Accept-Encoding: gzip` and checks the
 * response's own header, so the claim is observed rather than inferred from a
 * build flag.
 */

const SERVICE_PORT = 8170;

const hasZlib = (() => {
  if (realLibuvcpp === undefined) return false;
  const config = join(realLibuvcpp.prefix, "include", "uvcpp", "uvcpp_config.h");
  if (!existsSync(config)) return false;
  const text = readFileSync(config, "utf8");
  return /#\s*define\s+UVCPP_ZLIB_ENABLE\s+1\b/.test(text);
})();

const hasCurl = (() => {
  try {
    execFileSync("curl", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const curl = promisify(execFile);

describe.skipIf(realLibuvcpp === undefined || !hasZlib || !hasCurl)(
  realLibuvcpp === undefined
    ? `gzip response compression — skipped: ${skipReason}`
    : !hasZlib
      ? `gzip response compression — skipped: libuvcpp ${realLibuvcpp.version} is not built with UVCPP_ZLIB_ENABLE=1`
      : !hasCurl
        ? "gzip response compression — skipped: curl is not installed"
        : `gzip response compression, on real CMake, libuvcpp ${realLibuvcpp.version}`,
  () => {
    afterAll(() => {
      cleanup();
    });

    it("returns content-encoding: gzip for a workspace declaring zlib", async () => {
      const root = join(scratch(), "zlib");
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
        "zlib",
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
        const result = await curl(
          "curl",
          [
            "-fsS",
            "-m",
            "5",
            "-D",
            "-",
            "-o",
            join(root, "body.bin"),
            "-H",
            "Accept-Encoding: gzip",
            `http://127.0.0.1:${String(SERVICE_PORT)}/hello`,
          ],
          { timeout: 20_000 },
        );
        const headers = result.stdout.toLowerCase();
        expect(headers).toContain("content-encoding: gzip");
        expect(headers).toContain("vary: accept-encoding");
      } finally {
        await service.stop();
      }
    }, 120_000);
  },
);
