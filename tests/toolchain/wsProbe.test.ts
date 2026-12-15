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
 * The outbound WebSocket client module on real services.
 *
 * A generated `websocket-echo` is the peer; a second generated service opens a
 * client connection, sends one text frame, and returns the echo. This is the
 * difference between "the header compiled" and "the client exchanged a frame".
 */

const TARGET_PORT = 8142;
const PROBE_PORT = 8143;

const hasWsClient =
  realLibuvcpp !== undefined &&
  realLibuvcpp.modules.includes("UVCPP_WEB_WS_ENABLE") &&
  realLibuvcpp.modules.includes("UVCPP_WEBAPP_ENABLE");

const bodyText = (result: Record<string, unknown>): string => {
  const body = result["body"];
  if (typeof body !== "object" || body === null) return "";
  const text = (body as { readonly text?: unknown }).text;
  return typeof text === "string" ? text : "";
};

describe.skipIf(realLibuvcpp === undefined || !hasWsClient)(
  realLibuvcpp === undefined
    ? `the outbound WebSocket client module — skipped: ${skipReason}`
    : !hasWsClient
      ? `the outbound WebSocket client module — skipped: libuvcpp ${realLibuvcpp.version} does not report both UVCPP_WEB_WS_ENABLE and UVCPP_WEBAPP_ENABLE`
      : `the outbound WebSocket client module, on real CMake, libuvcpp ${realLibuvcpp.version}`,
  () => {
    afterAll(() => {
      cleanup();
    });

    it("sends a frame and returns the peer's echo", async () => {
      const target = await createWorkspace("websocket-echo", TARGET_PORT);
      const probe = await createWorkspace(
        "hello-http",
        PROBE_PORT,
        ["ws-client"],
        ["ws-probe"],
        "split",
      );
      for (const workspace of [target, probe]) {
        const build = resultOrThrow(await buildWorkspace(workspace));
        expect(
          build["succeeded"],
          JSON.stringify(build["diagnostics"] ?? build).slice(0, 2_000),
        ).toBe(true);
      }

      const targetService = await startService(target);
      const probeService = await startService(probe, {
        env: { UVP_WS_URL: `ws://127.0.0.1:${String(TARGET_PORT)}/echo` },
      });
      try {
        const response = await runCli([
          "http",
          `http://127.0.0.1:${String(PROBE_PORT)}/ws-probe`,
          "--json",
        ]);
        expect(response.exit, response.stderr).toBe(EXIT_OK);
        const result = resultOrThrow(response);
        expect(result["status"]).toBe(200);
        expect(bodyText(result)).toBe("ping");
      } finally {
        await probeService.stop();
        await targetService.stop();
      }
    }, 120_000);
  },
);
