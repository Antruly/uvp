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
 * A generated Vue frontend, built and served by the generated C++ service.
 *
 * `uvp build` deliberately never runs Node, and the generated C++ service answers
 * `GET /` with 503 until `frontend/dist/index.html` exists. That leaves one
 * question no renderer test can answer: after `uvp frontend build` runs `npm ci`
 * and Vite, does the service actually serve the built page?
 *
 * The test starts a real libuvcpp service and asks for `/`. The body must carry
 * the Vue mount point and an asset path emitted by Vite; a 200 alone could be the
 * static fallback or an error page that happened to use the same status.
 *
 * This lane needs npm and registry access for the committed lockfile. When
 * libuvcpp is absent the whole file skips with the same named reason as the other
 * acceptance lanes; a machine without a C++ toolchain has nothing to build.
 */

const PORT = 8353;

describe.skipIf(realLibuvcpp === undefined)(
  realLibuvcpp === undefined
    ? `a Vue frontend served by a generated service — skipped: ${skipReason}`
    : `a Vue frontend served by a generated service, on real CMake and libuvcpp ${realLibuvcpp.version}`,
  () => {
    afterAll(() => {
      cleanup();
    });

    it("builds the frontend and serves its index and assets", async () => {
      // `createWorkspace` does not take a frontend selector; initialize the
      // frontend-enabled workspace in its own directory so the helper's contract
      // stays small and this test owns the extra flag.
      const root = join(scratch(), "frontend-vue");
      const initialized = await runCli([
        "init",
        root,
        "--name",
        "svc",
        "--template",
        "hello-http",
        "--port",
        String(PORT),
        "--frontend",
        "vue3",
        "--json",
      ]);
      expect(initialized.exit, initialized.stderr).toBe(EXIT_OK);

      const frontend = await runCli(["frontend", "build", root, "--json"]);
      expect(frontend.exit, frontend.stderr || frontend.stdout.slice(0, 800)).toBe(EXIT_OK);
      const frontendResult = resultOrThrow(frontend);
      expect(frontendResult["built"]).toBe(true);
      expect(frontendResult["steps_succeeded"]).toBe(true);
      expect(existsSync(join(root, "frontend", "dist", "index.html"))).toBe(true);

      const built: Workspace = {
        name: "svc",
        template: "hello-http",
        port: PORT,
        root,
        buildDir: join(root, "build"),
        binary: join(root, "build", "svc" + EXE),
      };
      const buildResult = resultOrThrow(await buildWorkspace(built));
      expect(
        buildResult["succeeded"],
        JSON.stringify(buildResult["diagnostics"] ?? buildResult).slice(0, 2_000),
      ).toBe(true);

      const service = await startService(built);
      try {
        const response = await runCli(["http", `http://127.0.0.1:${String(PORT)}/`, "--json"]);
        expect(response.exit, response.stderr || response.stdout.slice(0, 800)).toBe(EXIT_OK);
        const result = resultOrThrow(response);
        expect(result["status"]).toBe(200);
        const body = result["body"];
        const text =
          typeof body === "object" &&
          body !== null &&
          typeof (body as { text?: unknown }).text === "string"
            ? String((body as { text: unknown }).text)
            : "";
        expect(text).toContain('<div id="app"></div>');
        expect(text).toContain("/assets/");
      } finally {
        await service.stop();
      }
    }, 600_000);
  },
);
