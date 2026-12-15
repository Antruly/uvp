import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { packTemplatePackage } from "./templatePack.js";

const roots: string[] = [];

const makePackage = async (): Promise<string> => {
  const root = await mkdtemp(path.join(tmpdir(), "uvp-pack-test-"));
  roots.push(root);
  await mkdir(path.join(root, "files", "src"), { recursive: true });
  await writeFile(path.join(root, "files", "src", "main.cc"), "int main() { return 0; }\n");
  await writeFile(
    path.join(root, "template.json"),
    `${JSON.stringify(
      {
        schema: "uvp.template/1",
        id: "acme-pack",
        version: "1.0.0",
        name: "Acme pack",
        category: "backend",
        files: [],
        license: { spdx: "MIT", file: "LICENSE" },
        provenance: { author: "Acme", createdAt: "2026-10-18T00:00:00Z" },
      },
      null,
      2,
    )}\n`,
  );
  await writeFile(path.join(root, "LICENSE"), "MIT\n");
  await writeFile(path.join(root, "README.md"), "# Acme pack\n");
  return root;
};

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("uvp template pack", () => {
  it("recomputes files[] and preserves the rest of the manifest", async () => {
    const root = await makePackage();
    const result = await packTemplatePackage(root);
    expect(result.problems).toEqual([]);
    expect(result.changed).toBe(true);
    expect(result.written).toBe(true);
    expect(result.files).toEqual([
      {
        path: "src/main.cc",
        digest: expect.stringMatching(/^sha256:[0-9a-f]{64}$/u),
        bytes: Buffer.byteLength("int main() { return 0; }\n"),
      },
    ]);
    const manifest = JSON.parse(await readFile(path.join(root, "template.json"), "utf8")) as {
      files: unknown;
      license: unknown;
    };
    expect(manifest.files).toEqual(result.files);
    expect(manifest.license).toEqual({ spdx: "MIT", file: "LICENSE" });
  });

  it("--check reports stale files[] without writing", async () => {
    const root = await makePackage();
    await packTemplatePackage(root);
    await writeFile(path.join(root, "files", "src", "main.cc"), "int main() { return 1; }\n");
    const before = await readFile(path.join(root, "template.json"), "utf8");
    const check = await packTemplatePackage(root, { check: true });
    expect(check.stale).toBe(true);
    expect(check.written).toBe(false);
    expect(check.changed).toBe(true);
    expect(await readFile(path.join(root, "template.json"), "utf8")).toBe(before);
  });

  it("refuses symlinks", async () => {
    const root = await makePackage();
    await import("node:fs/promises").then(({ symlink }) =>
      symlink(path.join(root, "files", "src", "main.cc"), path.join(root, "files", "link.cc")),
    );
    const result = await packTemplatePackage(root);
    expect(result.problems.join("\n")).toContain("symlinks are not allowed");
    expect(result.written).toBe(false);
  });
});
