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
 * Split layouts across every built-in template.
 *
 * The split renderer was first exercised on `websocket-test`, `hello-http`, and
 * `rest-api`. That missed a real defect in `websocket-echo`: its own `/echo`
 * handler called `PushLog`/`NowMs`, which are private to `echo_log.cpp` once the
 * module is split into its own translation unit. A unit test could see the
 * string; only a real compile of every template can say the generated assembly
 * links.
 *
 * The module selections here are the compositions a caller can actually ask
 * for: `rest-api` already owns `/healthz`, `static-files` already owns `/`, and
 * `websocket-echo` keeps its own `/echo` while gaining the echo log. Each tree
 * is built against the same real libuvcpp the other toolchain lanes use.
 *
 * The runtime case is separate: it proves the `websocket-echo` split tree not
 * only compiles, but accepts a frame through the exported log hook.
 */

interface SplitCase {
  readonly template: string;
  readonly features: readonly string[];
  readonly modules: readonly string[];
  readonly port: number;
}

const CASES: readonly SplitCase[] = [
  {
    template: "hello-http",
    features: ["websocket"],
    modules: ["health", "echo-log", "evidence-log", "websocket-echo", "static-console"],
    port: 8120,
  },
  {
    template: "rest-api",
    features: ["websocket"],
    modules: ["echo-log", "evidence-log", "websocket-echo", "static-console"],
    port: 8121,
  },
  {
    template: "websocket-echo",
    features: ["websocket"],
    modules: ["echo-log"],
    port: 8122,
  },
  {
    template: "websocket-test",
    features: ["websocket"],
    modules: ["health", "echo-log", "evidence-log", "websocket-echo", "static-console"],
    port: 8123,
  },
  {
    template: "soap-service",
    features: ["websocket"],
    modules: ["health", "echo-log", "evidence-log", "websocket-echo", "static-console"],
    port: 8124,
  },
  {
    template: "static-files",
    features: ["websocket"],
    modules: ["echo-log", "evidence-log", "websocket-echo"],
    port: 8125,
  },
  {
    template: "http3-service",
    features: ["tls", "http3"],
    modules: [],
    port: 8126,
  },
];

const diagnosticsOf = (result: Record<string, unknown>): string =>
  JSON.stringify(result["diagnostics"] ?? result).slice(0, 2_000);

describe.skipIf(realLibuvcpp === undefined)(
  realLibuvcpp === undefined
    ? `split layouts on every template — skipped: ${skipReason}`
    : `split layouts on every template, on real CMake and libuvcpp ${realLibuvcpp.version}`,
  () => {
    afterAll(() => {
      cleanup();
    });

    it("builds every template with its composable modules split into files", async () => {
      for (const entry of CASES) {
        const workspace = await createWorkspace(
          entry.template,
          entry.port,
          entry.features,
          entry.modules,
          "split",
        );
        const result = resultOrThrow(await buildWorkspace(workspace));
        expect(
          result["succeeded"],
          `${entry.template} split failed to build: ${diagnosticsOf(result)}`,
        ).toBe(true);
        expect(result["exit_code"], entry.template).toBe(0);
      }
    }, 600_000);

    it("serves and echoes on a split websocket-echo workspace", async () => {
      const workspace = await createWorkspace(
        "websocket-echo",
        8127,
        ["websocket"],
        ["echo-log"],
        "split",
      );
      const built = resultOrThrow(await buildWorkspace(workspace));
      expect(built["succeeded"], diagnosticsOf(built)).toBe(true);

      const service = await startService(workspace);
      try {
        const probe = await runCli([
          "ws",
          `ws://127.0.0.1:${String(workspace.port)}/echo`,
          "--send",
          "split",
          "--expect-frame",
          "split",
          "--json",
        ]);
        expect(probe.exit, probe.stderr).toBe(0);
        const result = resultOrThrow(probe);
        expect(result["upgraded"]).toBe(true);
        expect(result["expectations_met"]).toBe(true);
      } finally {
        await service.stop();
      }
    }, 120_000);
  },
);
