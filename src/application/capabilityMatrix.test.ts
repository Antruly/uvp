import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { TEMPLATE_IDS } from "./templates.js";
import { UVP_FEATURES } from "../domain/features.js";
import { UVP_MODULES } from "../domain/modules.js";

/**
 * Capability matrix honesty (#348).
 *
 * `docs/capability-matrix.json` records the generator's template/module/feature
 * surface plus platform and capability rows. This test fails when:
 *   - the generator has a template/module/feature the matrix does not list, or
 *     the matrix lists one the generator does not have;
 *   - a status is anything other than Observed / Unknown / Skipped;
 *   - an Observed row has no auditable evidence (CI URL, or local command +
 *     exit code + result);
 *   - a Skipped / Unknown row fails to name the missing prerequisite;
 *   - a required capability row is absent from the Linux/Windows matrix.
 *
 * The negative cases at the bottom mutate a copy of the matrix and assert the
 * same validator rejects it, so the checks cannot rot into "always green".
 */

type Status = "Observed" | "Unknown" | "Skipped";
interface Evidence {
  kind?: string;
  command?: unknown;
  exit_code?: unknown;
  result?: unknown;
  url?: unknown;
}
interface MatrixRow {
  name: string;
  status: string;
  evidence?: Evidence;
  prerequisite?: unknown;
}
interface PlatformRow {
  name: string;
  status: string;
  evidence?: Evidence;
  prerequisite?: unknown;
}
interface CapabilityRow {
  name: string;
  linux: MatrixRow;
  windows: MatrixRow;
}
interface MatrixDocument {
  schema?: unknown;
  generator?: {
    templates?: MatrixRow[];
    modules?: MatrixRow[];
    features?: MatrixRow[];
  };
  platforms?: PlatformRow[];
  capabilities?: CapabilityRow[];
}

const REQUIRED_CAPABILITIES = [
  "HTTP service",
  "WebSocket",
  "HTTP client",
  "WS client",
  "SOCKS5",
  "HTTP proxy",
  "TCP/UDP echo",
  "Redis",
  "ORM CRUD",
  "Compression",
  "C ABI",
  "DB drivers",
];

const STATUSES: readonly Status[] = ["Observed", "Unknown", "Skipped"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const evidenceProblem = (row: { evidence?: Evidence }): string | undefined => {
  const ev = row.evidence;
  if (!isRecord(ev)) return "Observed row has no evidence object";
  const url = ev["url"];
  if (typeof url === "string" && /^https?:\/\//u.test(url)) return undefined;
  const command = ev["command"];
  const exitCode = ev["exit_code"];
  const result = ev["result"];
  if (typeof command !== "string" || command.trim() === "") {
    return "Observed row needs a CI run/job URL or a local command";
  }
  if (typeof exitCode !== "number" || !Number.isInteger(exitCode)) {
    return "Observed local evidence needs an integer exit_code";
  }
  if (typeof result !== "string" || result.trim() === "") {
    return "Observed local evidence needs a reproducible result";
  }
  return undefined;
};

const rowProblems = (label: string, row: unknown): string[] => {
  if (!isRecord(row)) return [`${label}: row is not an object`];
  const problems: string[] = [];
  const name = row["name"];
  if (typeof name !== "string" || name === "") problems.push(`${label}: missing name`);
  const status = row["status"];
  if (typeof status !== "string" || !(STATUSES as readonly string[]).includes(status)) {
    problems.push(`${label}: status ${JSON.stringify(status)} is not Observed/Unknown/Skipped`);
    return problems;
  }
  if (status === "Observed") {
    const problem = evidenceProblem(row as { evidence?: Evidence });
    if (problem !== undefined) problems.push(`${label}: ${problem}`);
  } else {
    const prerequisite = row["prerequisite"];
    if (typeof prerequisite !== "string" || prerequisite.trim() === "") {
      problems.push(`${label}: ${status} row must name the missing prerequisite`);
    }
  }
  return problems;
};

const nameSetProblems = (
  label: string,
  rows: readonly MatrixRow[] | undefined,
  expected: readonly string[],
): string[] => {
  if (!Array.isArray(rows)) return [`${label}: missing list`];
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (!isRecord(row)) continue;
    const name = row["name"];
    if (typeof name !== "string") continue;
    if (seen.has(name)) problems.push(`${label}: duplicate row ${name}`);
    seen.add(name);
  }
  for (const name of expected) {
    if (!seen.has(name)) problems.push(`${label}: missing row ${name}`);
  }
  for (const name of seen) {
    if (!expected.includes(name)) problems.push(`${label}: unexpected row ${name}`);
  }
  return problems;
};

const validateMatrix = (value: unknown): string[] => {
  if (!isRecord(value)) return ["matrix is not an object"];
  const doc = value as MatrixDocument;
  const problems: string[] = [];
  if (doc.schema !== 1) problems.push("matrix schema must be 1");
  const generator = doc.generator;
  if (!isRecord(generator)) return [...problems, "matrix has no generator section"];
  problems.push(
    ...nameSetProblems("templates", generator.templates, TEMPLATE_IDS),
    ...nameSetProblems("modules", generator.modules, UVP_MODULES),
    ...nameSetProblems("features", generator.features, UVP_FEATURES),
  );
  for (const [label, rows] of [
    ["templates", generator.templates],
    ["modules", generator.modules],
    ["features", generator.features],
  ] as const) {
    for (const row of rows ?? []) {
      problems.push(...rowProblems(`${label}/${isRecord(row) ? String(row["name"]) : "?"}`, row));
    }
  }
  const platforms = Array.isArray(doc.platforms) ? doc.platforms : [];
  const platformByName = new Map(platforms.map((p) => [p.name, p]));
  for (const required of ["linux-x64", "windows-x64"]) {
    const row = platformByName.get(required);
    if (row === undefined) problems.push(`platforms: missing row ${required}`);
    else problems.push(...rowProblems(`platforms/${required}`, row));
  }
  const capabilities = Array.isArray(doc.capabilities) ? doc.capabilities : [];
  const capNames = new Set(capabilities.map((c) => c.name));
  for (const required of REQUIRED_CAPABILITIES) {
    if (!capNames.has(required)) problems.push(`capabilities: missing row ${required}`);
  }
  for (const cap of capabilities) {
    if (!isRecord(cap.linux)) problems.push(`capabilities/${cap.name}: missing linux row`);
    else problems.push(...rowProblems(`capabilities/${cap.name}/linux`, cap.linux));
    if (!isRecord(cap.windows)) problems.push(`capabilities/${cap.name}: missing windows row`);
    else problems.push(...rowProblems(`capabilities/${cap.name}/windows`, cap.windows));
  }
  return problems;
};

const MATRIX_PATH = join(import.meta.dirname, "..", "..", "docs", "capability-matrix.json");

const loadMatrix = (): unknown => JSON.parse(readFileSync(MATRIX_PATH, "utf8")) as unknown;

const cloneMatrix = (): MatrixDocument =>
  JSON.parse(readFileSync(MATRIX_PATH, "utf8")) as MatrixDocument;

describe("the capability matrix matches the generator", () => {
  it("records every template, module, feature, platform, and required capability", () => {
    expect(validateMatrix(loadMatrix())).toEqual([]);
  });

  it("lists exactly the generator's templates, modules, and features", () => {
    const doc = cloneMatrix();
    expect(doc.generator?.templates?.map((row) => row.name)).toEqual([...TEMPLATE_IDS]);
    expect(doc.generator?.modules?.map((row) => row.name)).toEqual([...UVP_MODULES]);
    expect(doc.generator?.features?.map((row) => row.name)).toEqual([...UVP_FEATURES]);
  });

  it("fails when a template row is deleted from the matrix", () => {
    const doc = cloneMatrix();
    doc.generator?.templates?.splice(0, 1);
    const problems = validateMatrix(doc);
    expect(problems.join("\n")).toContain("templates: missing row hello-http");
  });

  it("fails when a module row is deleted from the matrix", () => {
    const doc = cloneMatrix();
    doc.generator?.modules?.splice(0, 1);
    expect(validateMatrix(doc).join("\n")).toContain("modules: missing row health");
  });

  it("fails when a generator template is absent from the matrix (extra matrix row)", () => {
    const doc = cloneMatrix();
    doc.generator?.templates?.push({
      name: "ghost-template",
      status: "Unknown",
      prerequisite: "not generated by uvp",
    });
    expect(validateMatrix(doc).join("\n")).toContain("templates: unexpected row ghost-template");
  });

  it("fails when Observed evidence is removed", () => {
    const doc = cloneMatrix();
    const row = doc.generator?.templates?.[0];
    if (row !== undefined) delete row.evidence;
    expect(validateMatrix(doc).join("\n")).toContain("Observed row has no evidence");
  });

  it("fails when Observed evidence has no command or exit code", () => {
    const doc = cloneMatrix();
    const row = doc.capabilities?.[0]?.linux;
    if (row !== undefined) {
      row.evidence = { command: "echo ok", result: "ok" };
    }
    expect(validateMatrix(doc).join("\n")).toContain("integer exit_code");
  });

  it("fails when a status is not Observed/Unknown/Skipped", () => {
    const doc = cloneMatrix();
    const row = doc.generator?.modules?.[0];
    if (row !== undefined) row.status = "Complete";
    expect(validateMatrix(doc).join("\n")).toContain("is not Observed/Unknown/Skipped");
  });

  it("fails when a Skipped row loses its prerequisite", () => {
    const doc = cloneMatrix();
    const row = doc.platforms?.find((p) => p.name === "windows-x64");
    if (row !== undefined) {
      row.status = "Skipped";
      delete row.evidence;
      delete row.prerequisite;
    }
    expect(validateMatrix(doc).join("\n")).toContain("must name the missing prerequisite");
  });

  it("fails when a required capability row is removed", () => {
    const doc = cloneMatrix();
    const index = doc.capabilities?.findIndex((c) => c.name === "C ABI") ?? -1;
    if (index >= 0) doc.capabilities?.splice(index, 1);
    expect(validateMatrix(doc).join("\n")).toContain("capabilities: missing row C ABI");
  });
});
