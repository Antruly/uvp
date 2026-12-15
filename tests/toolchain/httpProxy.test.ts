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
  skipReason,
  startService,
} from "../support/realLibuvcpp.js";

/**
 * The HTTP proxy module on real services.
 *
 * A generated target answers a plain HTTP request; curl sends the same request
 * through the generated proxy. The proxy's own listener is the only thing under
 * test, so the target is fetched directly first as a control.
 */

const TARGET_PORT = 8153;
const SERVICE_PORT = 8154;
const PROXY_PORT = 8155;

const hasCurl = (() => {
  try {
    execFileSync("curl", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const hasProxyHeader =
  realLibuvcpp !== undefined &&
  existsSync(join(realLibuvcpp.prefix, "include", "net", "uvcpp_http_proxy_server.h"));

const curl = promisify(execFile);

const sleep = async (ms: number): Promise<void> =>
  await new Promise((resolve) => setTimeout(resolve, ms));

describe.skipIf(realLibuvcpp === undefined || !hasCurl || !hasProxyHeader)(
  realLibuvcpp === undefined
    ? `the HTTP proxy module — skipped: ${skipReason}`
    : !hasCurl
      ? "the HTTP proxy module — skipped: curl is not installed"
      : !hasProxyHeader
        ? `the HTTP proxy module — skipped: libuvcpp ${realLibuvcpp.version} does not ship net/uvcpp_http_proxy_server.h`
        : `the HTTP proxy module, on real CMake, libuvcpp ${realLibuvcpp.version}`,
  () => {
    afterAll(() => {
      cleanup();
    });

    it("forwards a request through the loopback proxy to a generated target", async () => {
      const target = await createWorkspace("hello-http", TARGET_PORT);
      const proxy = await createWorkspace(
        "hello-http",
        SERVICE_PORT,
        ["http-proxy"],
        ["http-proxy"],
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
        env: { UVP_HTTP_PROXY_PORT: String(PROXY_PORT) },
      });
      try {
        let body = "";
        for (let attempt = 0; attempt < 30; attempt += 1) {
          try {
            const result = await curl(
              "curl",
              [
                "-fsS",
                "-m",
                "4",
                "-x",
                `http://127.0.0.1:${String(PROXY_PORT)}`,
                `http://127.0.0.1:${String(TARGET_PORT)}/hello`,
              ],
              { timeout: 8_000 },
            );
            body = result.stdout;
            break;
          } catch {
            if (attempt === 29) throw new Error("curl through the HTTP proxy never succeeded");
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
