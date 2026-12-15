import { execFile, execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

import { afterAll, describe, expect, it } from "vitest";

import {
  buildWorkspace,
  cleanup,
  createWorkspace,
  realLibuvcpp,
  resultOrThrow,
  runCli,
  skipReason,
  startService,
} from "../support/realLibuvcpp.js";

/**
 * The SOCKS5 proxy module on real services.
 *
 * The proxy listener is a second socket on its own loop, so the observation has
 * to leave uvp's HTTP client and go through the proxy itself: curl with
 * `--socks5-hostname` asks the proxy to resolve and connect to a generated
 * target. A build-only test cannot distinguish that from a web route.
 */

const TARGET_PORT = 8144;
const SERVICE_PORT = 8145;
const PROXY_PORT = 8146;

const hasCurl = (() => {
  try {
    execFileSync("curl", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const hasSocks5Header =
  realLibuvcpp !== undefined &&
  existsSync(join(realLibuvcpp.prefix, "include", "net", "uvcpp_socks5_server.h"));

const curl = promisify(execFile);

const sleep = async (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

describe.skipIf(realLibuvcpp === undefined || !hasCurl || !hasSocks5Header)(
  realLibuvcpp === undefined
    ? `the SOCKS5 proxy module — skipped: ${skipReason}`
    : !hasCurl
      ? "the SOCKS5 proxy module — skipped: curl is not installed"
      : !hasSocks5Header
        ? `the SOCKS5 proxy module — skipped: libuvcpp ${realLibuvcpp.version} does not ship net/uvcpp_socks5_server.h`
        : `the SOCKS5 proxy module, on real CMake, libuvcpp ${realLibuvcpp.version}`,
  () => {
    afterAll(() => {
      cleanup();
    });

    it("proxies a request to a generated target through the loopback listener", async () => {
      const target = await createWorkspace("hello-http", TARGET_PORT);
      const proxy = await createWorkspace(
        "hello-http",
        SERVICE_PORT,
        ["socks5"],
        ["socks5-proxy"],
        "split",
      );
      for (const workspace of [target, proxy]) {
        const build = resultOrThrow(await buildWorkspace(workspace));
        expect(
          build["succeeded"],
          JSON.stringify(build["diagnostics"] ?? build).slice(0, 2_000),
        ).toBe(true);
      }

      const targetService = await startService(target);
      const proxyService = await startService(proxy, {
        env: { UVP_SOCKS5_PORT: String(PROXY_PORT) },
      });
      try {
        const response = await runCli([
          "http",
          `http://127.0.0.1:${String(TARGET_PORT)}/hello`,
          "--json",
        ]);
        expect(response.exit, response.stderr).toBe(0);
        const direct = resultOrThrow(response);
        expect(direct["status"]).toBe(200);

        let body = "";
        for (let attempt = 0; attempt < 30; attempt += 1) {
          try {
            const result = await curl(
              "curl",
              [
                "-fsS",
                "-m",
                "4",
                "--socks5-hostname",
                `127.0.0.1:${String(PROXY_PORT)}`,
                `http://127.0.0.1:${String(TARGET_PORT)}/hello`,
              ],
              { timeout: 8_000 },
            );
            body = result.stdout;
            break;
          } catch {
            if (attempt === 29) throw new Error("curl through the SOCKS5 proxy never succeeded");
            await sleep(100);
          }
        }
        expect(body).toContain("Hello, AI");
      } finally {
        await proxyService.stop();
        await targetService.stop();
      }
    }, 120_000);
  },
);
