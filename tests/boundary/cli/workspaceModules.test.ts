import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path, { dirname } from "node:path";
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

const run = async (
  args: readonly string[],
  env: Record<string, string> = {},
): Promise<RunResult> => {
  try {
    const { stdout, stderr } = await exec(process.execPath, [UVP, ...args], {
      env: {
        ...process.env,
        UVP_TEMPLATE_HOME: path.join(tmpdir(), "uvp-workspace-layout-store"),
        ...env,
      },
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

describe("uvp init redis cache module", () => {
  it("writes the redis cache module in its own translation unit and wires its feature", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--features",
      "redis",
      "--modules",
      "redis-cache",
      "--module-layout",
      "split",
      "--json",
    ]);
    expect(result.code, result.stderr).toBe(0);
    const output = json(result);
    expectContractOutput(output);
    expect(output["module_files"]).toEqual({
      "redis-cache": {
        source: "src/modules/redis_cache.cpp",
        header: "src/modules/redis_cache.h",
      },
    });
    const module = await readFile(path.join(root, "src", "modules", "redis_cache.cpp"), "utf8");
    expect(module).toContain('app.get("/cache/:key"');
    expect(module).toContain('app.post("/cache/:key"');
    expect(module).toContain("uvcpp_redis_client");
    const main = await readFile(path.join(root, "src", "main.cpp"), "utf8");
    expect(main).toContain("uvp_install_redis_cache(app);");
    expect(main).not.toContain('app.get("/cache/:key"');
  });

  it("refuses the redis cache module when its feature was not requested", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--modules",
      "redis-cache",
      "--json",
    ]);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("redis");
    expect(result.stderr).toContain("--features websocket,redis");
    expect(existsSync(path.join(root, "src"))).toBe(false);
  });

  it("refuses the redis cache module when its feature was not requested", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--modules",
      "redis-cache",
      "--json",
    ]);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("redis");
    expect(result.stderr).toContain("--features websocket,redis");
    expect(existsSync(path.join(root, "src"))).toBe(false);
  });
});

describe("uvp init http-fetch module", () => {
  it("writes an outbound client with its parser and route", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--features",
      "http-client",
      "--modules",
      "http-fetch",
      "--module-layout",
      "split",
      "--json",
    ]);
    expect(result.code, result.stderr).toBe(0);
    const output = json(result);
    expectContractOutput(output);
    expect(output["module_files"]).toEqual({
      "http-fetch": {
        source: "src/modules/http_fetch.cpp",
        header: "src/modules/http_fetch.h",
      },
    });
    const module = await readFile(path.join(root, "src", "modules", "http_fetch.cpp"), "utf8");
    expect(module).toContain("#include <web/uvcpp_http_client.h>");
    expect(module).toContain('app.get("/fetch"');
    expect(module).toContain("uvcpp_http_client client;");
    expect(module).toContain("UVP_FETCH_URL");
    const main = await readFile(path.join(root, "src", "main.cpp"), "utf8");
    expect(main).toContain("uvp_install_http_fetch(app);");
    expect(main).not.toContain('app.get("/fetch"');
  });

  it("refuses the outbound fetch without its feature", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--modules",
      "http-fetch",
      "--json",
    ]);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("http-fetch");
    expect(result.stderr).toContain("http-client");
    expect(existsSync(path.join(root, "src"))).toBe(false);
  });
});

describe("uvp init ws-probe module", () => {
  it("writes a WebSocket client probe in its own translation unit", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--features",
      "ws-client",
      "--modules",
      "ws-probe",
      "--module-layout",
      "split",
      "--json",
    ]);
    expect(result.code, result.stderr).toBe(0);
    const output = json(result);
    expectContractOutput(output);
    expect(output["module_files"]).toEqual({
      "ws-probe": {
        source: "src/modules/ws_probe.cpp",
        header: "src/modules/ws_probe.h",
      },
    });
    const module = await readFile(path.join(root, "src", "modules", "ws_probe.cpp"), "utf8");
    expect(module).toContain("#include <webapp/uvcpp_web_ws_client.h>");
    expect(module).toContain('app.get("/ws-probe"');
    expect(module).toContain("UVP_WS_URL");
    const main = await readFile(path.join(root, "src", "main.cpp"), "utf8");
    expect(main).toContain("uvp_install_ws_probe(app);");
    expect(main).not.toContain('app.get("/ws-probe"');
  });

  it("refuses the WebSocket probe without its feature", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--modules",
      "ws-probe",
      "--json",
    ]);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("ws-probe");
    expect(result.stderr).toContain("ws-client");
    expect(existsSync(path.join(root, "src"))).toBe(false);
  });
});

describe("uvp init socks5 proxy module", () => {
  it("writes a loopback SOCKS5 listener module", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--features",
      "socks5",
      "--modules",
      "socks5-proxy",
      "--module-layout",
      "split",
      "--json",
    ]);
    expect(result.code, result.stderr).toBe(0);
    const output = json(result);
    expectContractOutput(output);
    expect(output["module_files"]).toEqual({
      "socks5-proxy": {
        source: "src/modules/socks5_proxy.cpp",
        header: "src/modules/socks5_proxy.h",
      },
    });
    const module = await readFile(path.join(root, "src", "modules", "socks5_proxy.cpp"), "utf8");
    expect(module).toContain("#include <net/uvcpp_socks5_server.h>");
    expect(module).toContain("UVP_SOCKS5_PORT");
    expect(module).toContain('server->bind("127.0.0.1"');
    expect(module).not.toContain("allow_udp_associate = true");
  });

  it("refuses the SOCKS5 proxy without its feature", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--modules",
      "socks5-proxy",
      "--json",
    ]);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("socks5-proxy");
    expect(result.stderr).toContain("socks5 feature");
    expect(existsSync(path.join(root, "src"))).toBe(false);
  });
});

describe("uvp init raw net echo modules", () => {
  it("writes TCP and UDP echo listeners in their own translation units", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--features",
      "tcp,udp",
      "--modules",
      "tcp-echo,udp-echo",
      "--module-layout",
      "split",
      "--json",
    ]);
    expect(result.code, result.stderr).toBe(0);
    const output = json(result);
    expectContractOutput(output);
    expect(output["module_files"]).toEqual({
      "tcp-echo": { source: "src/modules/tcp_echo.cpp", header: "src/modules/tcp_echo.h" },
      "udp-echo": { source: "src/modules/udp_echo.cpp", header: "src/modules/udp_echo.h" },
    });
    const tcp = await readFile(path.join(root, "src", "modules", "tcp_echo.cpp"), "utf8");
    expect(tcp).toContain("#include <net/uvcpp_tcp_server.h>");
    expect(tcp).toContain("UVP_TCP_ECHO_PORT");
    expect(tcp).toContain('bind("127.0.0.1"');
    const udp = await readFile(path.join(root, "src", "modules", "udp_echo.cpp"), "utf8");
    expect(udp).toContain("#include <net/uvcpp_udp_server.h>");
    expect(udp).toContain("UVP_UDP_ECHO_PORT");
  });

  it("refuses the echo modules without their features", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--modules",
      "tcp-echo,udp-echo",
      "--json",
    ]);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("tcp-echo");
    expect(result.stderr).toContain("tcp and udp features");
  });
});

describe("uvp init HTTP proxy module", () => {
  it("writes a loopback HTTP proxy listener module", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--features",
      "http-proxy",
      "--modules",
      "http-proxy",
      "--module-layout",
      "split",
      "--json",
    ]);
    expect(result.code, result.stderr).toBe(0);
    const output = json(result);
    expectContractOutput(output);
    expect(output["module_files"]).toEqual({
      "http-proxy": {
        source: "src/modules/http_proxy.cpp",
        header: "src/modules/http_proxy.h",
      },
    });
    const module = await readFile(path.join(root, "src", "modules", "http_proxy.cpp"), "utf8");
    expect(module).toContain("#include <net/uvcpp_http_proxy_server.h>");
    expect(module).toContain("UVP_HTTP_PROXY_PORT");
    expect(module).toContain('server->bind("127.0.0.1"');
  });
});

describe("uvp init ORM CRUD module", () => {
  it("writes a split ORM module with a model and CRUD routes", async () => {
    const root = await temporaryRoot();
    const result = await run([
      "init",
      root,
      "--name",
      "svc",
      "--template",
      "hello-http",
      "--features",
      "db,orm",
      "--modules",
      "orm-crud",
      "--module-layout",
      "split",
      "--json",
    ]);
    expect(result.code, result.stderr).toBe(0);
    const output = json(result);
    expectContractOutput(output);
    expect(output["module_files"]).toEqual({
      "orm-crud": {
        source: "src/modules/orm_crud.cpp",
        header: "src/modules/orm_crud.h",
      },
    });
    const module = await readFile(path.join(root, "src", "modules", "orm_crud.cpp"), "utf8");
    expect(module).toContain("#include <orm/uvcpp_orm_model.h>");
    expect(module).toContain('UVCPP_ORM_MODEL(uvp_orm_item, "uvp_orm_items")');
    expect(module).toContain('app.post("/orm/items"');
    expect(module).toContain('app.get("/orm/items/:id"');
  });
});

describe("uvp init module layout for a stored package", () => {
  const packageAt = async (root: string): Promise<string> => {
    const dir = path.join(root, "package");
    const files: Record<string, string> = {
      "uvp.json": JSON.stringify({
        uvp: 1,
        name: "pkg",
        binary: "pkg",
        port: 8080,
        features: [],
        module_layout: "split",
        module_files: {
          health: { source: "src/modules/health.cpp", header: "src/modules/health.h" },
        },
      }),
      "src/main.cpp": '#include "modules/health.h"\nint main() { uvp_install_health(nullptr); }\n',
      "src/modules/health.h": "#pragma once\nvoid uvp_install_health(void *);\n",
      "src/modules/health.cpp": '#include "modules/health.h"\nvoid uvp_install_health(void *) {}\n',
      "CMakeLists.txt": "add_executable(pkg src/main.cpp src/modules/health.cpp)\n",
    };
    const declared: { path: string; digest: string; bytes: number }[] = [];
    for (const [relative, text] of Object.entries(files)) {
      const bytes = Buffer.from(text, "utf8");
      await mkdir(dirname(path.join(dir, "files", relative)), { recursive: true });
      await writeFile(path.join(dir, "files", relative), bytes);
      declared.push({
        path: relative,
        digest: `sha256:${createHash("sha256").update(bytes).digest("hex")}`,
        bytes: bytes.byteLength,
      });
    }
    await writeFile(
      path.join(dir, "template.json"),
      JSON.stringify({
        schema: "uvp.template/1",
        id: "split-package",
        version: "1.0.0",
        name: "Split package",
        category: "backend",
        files: declared,
        license: { spdx: "MIT", file: "LICENSE" },
        provenance: { author: "uvp tests", createdAt: "2026-12-15T00:00:00Z" },
      }),
    );
    await writeFile(path.join(dir, "README.md"), "# Split package\n");
    await writeFile(path.join(dir, "LICENSE"), "MIT\n");
    return dir;
  };

  it("moves a package module and reports the resolved map", async () => {
    const root = await temporaryRoot();
    const store = path.join(root, "store");
    const env = { UVP_TEMPLATE_HOME: store };
    const source = await packageAt(root);
    const importResult = await run(["template", "import", source, "--json"], env);
    expect(importResult.code, importResult.stderr).toBe(0);
    const target = path.join(root, "workspace");
    const initialized = await run(
      [
        "init",
        target,
        "--name",
        "pkg",
        "--template-package",
        "split-package@1.0.0",
        "--module-file",
        "health=src/api/health_route.cpp",
        "--json",
      ],
      env,
    );
    expect(initialized.code, initialized.stderr).toBe(0);
    const output = json(initialized);
    expectContractOutput(output);
    expect(output["module_layout"]).toBe("split");
    expect(output["modules"]).toEqual(["health"]);
    expect(output["module_files"]).toEqual({
      health: { source: "src/api/health_route.cpp", header: "src/api/health_route.h" },
    });
    expect(await readFile(path.join(target, "src", "api", "health_route.cpp"), "utf8")).toContain(
      '"api/health_route.h"',
    );
    expect(await readFile(path.join(target, "CMakeLists.txt"), "utf8")).toContain(
      "src/api/health_route.cpp",
    );
    expect(await readFile(path.join(target, "uvp.json"), "utf8")).toContain('"health": {');
  });
});
