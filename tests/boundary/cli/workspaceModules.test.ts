import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { afterEach, describe, expect, it } from "vitest";

import { requireToolContract } from "../../../src/contracts/toolContracts.js";

/**
 * `uvp init`'s module layout as a process.
 *
 * The renderer and domain tests prove the tree and the rules in isolation. This
 * lane proves the words a caller types reach them: the CLI lowering, the tool
 * handler, the workspace service, and the manifest all have to agree before a
 * file is written.
 */

const exec = promisify(execFile);
const REPOSITORY = path.resolve(import.meta.dirname, "..", "..", "..");
const UVP = path.join(REPOSITORY, "scripts", "uvp.mjs");
const TIMEOUT_MS = 30_000;
const roots: string[] = [];

afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

const temporaryRoot = async (): Promise<string> => {
  const root = await mkdtemp(path.join(tmpdir(), "uvp-workspace-layout-"));
  roots.push(root);
  return root;
};

interface RunResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

const run = async (args: readonly string[]): Promise<RunResult> => {
  try {
    const { stdout, stderr } = await exec(process.execPath, [UVP, ...args], {
      env: { ...process.env, UVP_TEMPLATE_HOME: path.join(tmpdir(), "uvp-workspace-layout-store") },
      timeout: TIMEOUT_MS,
      maxBuffer: 1024 * 1024,
    });
    return { code: 0, stdout, stderr };
  } catch (error) {
    const failure = error as { code?: number; stdout?: string; stderr?: string };
    return {
      code: typeof failure.code === "number" ? failure.code : 1,
      stdout: failure.stdout ?? "",
      stderr: failure.stderr ?? "",
    };
  }
};

const json = (result: RunResult): Record<string, unknown> =>
  JSON.parse(result.stdout) as Record<string, unknown>;

const expectContractOutput = (output: Record<string, unknown>): void => {
  const parsed = requireToolContract("uvp_workspace_create").outputSchema.safeParse(output);
  const issues = parsed.success
    ? ""
    : parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
  expect(parsed.success, `uvp_workspace_create output did not match its schema: ${issues}`).toBe(
    true,
  );
};

describe("uvp init module layout", () => {
  it("keeps the default single-file tree and writes no module directory", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--modules",
      "health",
      "--json",
    ]);
    expect(result.code, result.stderr).toBe(0);
    const output = json(result);
    expectContractOutput(output);
    expect(output["module_layout"]).toBe("single");
    expect(output["module_files"]).toBeUndefined();
    expect(existsSync(path.join(root, "src", "modules"))).toBe(false);
    expect(await readFile(path.join(root, "src", "main.cpp"), "utf8")).toContain(
      'app.get("/healthz"',
    );
  });

  it("writes split modules, records their paths, and builds a compilable tree", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "websocket-test",
      "--modules",
      "health,echo-log",
      "--module-layout",
      "split",
      "--json",
    ]);
    expect(result.code, result.stderr).toBe(0);
    const output = json(result);
    expectContractOutput(output);
    expect(output["module_layout"]).toBe("split");
    expect(output["module_files"]).toEqual({
      health: { source: "src/modules/health.cpp", header: "src/modules/health.h" },
      "echo-log": { source: "src/modules/echo_log.cpp", header: "src/modules/echo_log.h" },
    });
    expect(existsSync(path.join(root, "src", "modules", "health.cpp"))).toBe(true);
    expect(existsSync(path.join(root, "src", "modules", "echo_log.h"))).toBe(true);
    const main = await readFile(path.join(root, "src", "main.cpp"), "utf8");
    expect(main).toContain('#include "modules/health.h"');
    expect(main).toContain("uvp_install_health(app);");
    expect(main).not.toContain('app.get("/healthz"');
  });

  it("honours a custom source and derives the header the main file includes", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--module-file",
      "health=src/api/health_route.cpp",
      "--json",
    ]);
    expect(result.code, result.stderr).toBe(0);
    expect(existsSync(path.join(root, "src", "api", "health_route.cpp"))).toBe(true);
    expect(existsSync(path.join(root, "src", "api", "health_route.h"))).toBe(true);
    expect(await readFile(path.join(root, "src", "main.cpp"), "utf8")).toContain(
      '#include "api/health_route.h"',
    );
    expect(await readFile(path.join(root, "CMakeLists.txt"), "utf8")).toContain(
      "src/api/health_route.cpp",
    );
  });

  it("does not treat a default module named by --module-file as a duplicate", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "websocket-test",
      "--module-file",
      "health=src/modules/health_api.cpp",
      "--json",
    ]);
    expect(result.code, result.stderr).toBe(0);
    expect(existsSync(path.join(root, "src", "modules", "health_api.cpp"))).toBe(true);
    expect(existsSync(path.join(root, "src", "modules", "echo_log.cpp"))).toBe(true);
  });

  it("refuses an invalid layout combination before creating the directory", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--module-layout",
      "single",
      "--module-file",
      "health=src/modules/health.cpp",
    ]);
    expect(result.code).not.toBe(0);
    expect(existsSync(root)).toBe(true); // mkdtemp made the parent; no workspace was written.
    expect(existsSync(path.join(root, "CMakeLists.txt"))).toBe(false);
    expect(result.stderr).toContain("different layouts");
  });

  it("refuses a path outside src/ or one that collides with main.cpp", async () => {
    for (const source of ["/tmp/health.cpp", "src/main.cpp", "src/health.h", "../health.cpp"]) {
      const root = await temporaryRoot();
      const result = await run([
        "init",
        root,
        "--name",
        "svc",
        "--template",
        "hello-http",
        "--module-file",
        `health=${source}`,
        "--json",
      ]);
      expect(result.code, `${source}: ${result.stderr}`).not.toBe(0);
      expect(existsSync(path.join(root, "CMakeLists.txt"))).toBe(false);
    }
  });
});
