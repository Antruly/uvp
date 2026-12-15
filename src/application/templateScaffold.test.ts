import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { packTemplatePackage } from "./templatePack.js";
import { scaffoldTemplatePackage } from "./templateScaffold.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("uvp template init scaffold", () => {
  it("creates a packable package with a starter C++ service", async () => {
    const root = path.join(await mkdtemp(path.join(tmpdir(), "uvp-scaffold-test-")), "acme-demo");
    roots.push(path.dirname(root));
    const result = await scaffoldTemplatePackage(root, {
      id: "acme-demo",
      version: "1.0.0",
      author: "Antruly",
    });
    expect(result.files).toBe(3);
    const manifest = JSON.parse(await readFile(path.join(root, "template.json"), "utf8")) as {
      id: string;
      version: string;
      files: readonly { path: string; digest: string; bytes: number }[];
      variables: Record<string, unknown>;
    };
    expect(manifest.id).toBe("acme-demo");
    expect(manifest.version).toBe("1.0.0");
    expect(manifest.files.map((file) => file.path)).toEqual([
      ".gitignore",
      "CMakeLists.txt",
      "src/main.cpp",
    ]);
    expect(manifest.variables).toHaveProperty("name");
    expect(manifest.variables).toHaveProperty("port");
    const source = await readFile(path.join(root, "files", "src", "main.cpp"), "utf8");
    expect(source).toContain("{{project.name}}");
    expect(source).toContain("{{project.port}}");
    const check = await packTemplatePackage(root, { check: true });
    expect(check.problems).toEqual([]);
    expect(check.stale).toBe(false);
  });

  it("refuses to overwrite a non-empty directory without --force", async () => {
    const root = path.join(await mkdtemp(path.join(tmpdir(), "uvp-scaffold-test-")), "acme-demo");
    roots.push(path.dirname(root));
    await scaffoldTemplatePackage(root, { id: "acme-demo", version: "1.0.0", author: "Antruly" });
    await expect(
      scaffoldTemplatePackage(root, { id: "acme-demo", version: "1.0.1", author: "Antruly" }),
    ).rejects.toThrow(/not empty/u);
  });
});
