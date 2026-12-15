import { afterAll, describe, expect, it } from "vitest";

import { EXIT_OK } from "../../src/cli/exitCodes.js";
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
 * The outbound HTTP client module on a real libuvcpp service.
 *
 * Two generated services are used: one target and one caller. The destination
 * is fixed by `UVP_FETCH_URL`, so this lane proves the generated code really
 * makes an outbound request and returns the upstream bytes; a compile-only test
 * would not distinguish a client that never connects from one that does.
 */

const TARGET_PORT = 8140;
const FETCH_PORT = 8141;

const hasHttpClient =
  realLibuvcpp !== undefined && realLibuvcpp.modules.includes("UVCPP_WEB_CLIENT_ENABLE");

const bodyText = (result: Record<string, unknown>): string => {
  const body = result["body"];
  if (typeof body !== "object" || body === null) return "";
  const text = (body as { readonly text?: unknown }).text;
  return typeof text === "string" ? text : "";
};

describe.skipIf(realLibuvcpp === undefined || !hasHttpClient)(
  realLibuvcpp === undefined
    ? `the outbound HTTP client module — skipped: ${skipReason}`
    : !hasHttpClient
      ? `the outbound HTTP client module — skipped: libuvcpp ${realLibuvcpp.version} does not report UVCPP_WEB_CLIENT_ENABLE`
      : `the outbound HTTP client module, on real CMake, libuvcpp ${realLibuvcpp.version}`,
  () => {
    afterAll(() => {
      cleanup();
    });

    it("fetches a configured target and returns its bytes", async () => {
      const target = await createWorkspace("hello-http", TARGET_PORT);
      const caller = await createWorkspace(
        "hello-http",
        FETCH_PORT,
        ["http-client"],
        ["http-fetch"],
        "split",
      );
      for (const workspace of [target, caller]) {
        const build = resultOrThrow(await buildWorkspace(workspace));
        expect(
          build["succeeded"],
          JSON.stringify(build["diagnostics"] ?? build).slice(0, 2_000),
        ).toBe(true);
      }

      const targetService = await startService(target);
      const callerService = await startService(caller, {
        env: { UVP_FETCH_URL: `http://127.0.0.1:${String(TARGET_PORT)}/hello` },
      });
      try {
        const response = await runCli([
          "http",
          `http://127.0.0.1:${String(FETCH_PORT)}/fetch`,
          "--json",
        ]);
        expect(response.exit, response.stderr).toBe(EXIT_OK);
        const result = resultOrThrow(response);
        expect(result["status"]).toBe(200);
        expect(bodyText(result)).toContain("Hello, AI");
      } finally {
        await callerService.stop();
        await targetService.stop();
      }
    }, 120_000);
  },
);
