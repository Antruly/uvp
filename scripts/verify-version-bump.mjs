#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { REPO_ROOT } from "./lib/paths.mjs";

/**
 * Enforce the uvp version policy at publish time.
 *
 * release-please chooses the bump from conventional commits; `versioning:
 * "default"` is what makes a `fix:` produce a patch instead of a minor. This
 * script is the independent release gate: it reads the two tags, the commits
 * between them, and rejects a bump that does not match the kind of work.
 *
 *   patch  fixes, performance, docs, refactors, tests, CI
 *   minor  a `feat:` or a breaking change
 *   major  a `feat!:` / `BREAKING CHANGE:` only
 *
 * The 0.4.0 -> 0.10.0 sequence is the counter-example this policy exists to
 * prevent: many small changes are not many versions.
 *
 * Usage:
 *   node scripts/verify-version-bump.mjs --self-test
 *   node scripts/verify-version-bump.mjs --tag uvp-agents-0.10.1
 *   node scripts/verify-version-bump.mjs --tag uvp-agents-0.10.1 --base-tag uvp-agents-0.10.0
 *
 * Exit 0 = policy satisfied; 1 = violation; 3 = prerequisite missing (no tag,
 * no previous tag, unreadable package.json), which means "not judged".
 */

const TAG_RE = /^uvp-agents-(\d+)\.(\d+)\.(\d+)$/u;
const FEATURE_RE = /^(?:feat(?:\([^)\n]*\))?!?:|Version-Bump:\s*(?:minor|major)\b)/mu;
const BREAKING_RE = /^(?:(?:feat|fix)(?:\([^)\n]*\))?!:|Version-Bump:\s*major\b)/mu;
const BREAKING_BODY_RE = /^BREAKING CHANGE:/mu;

const parseVersion = (value) => {
  const match = /^(\d+)\.(\d+)\.(\d+)$/u.exec(String(value).trim());
  return match === null ? null : match.slice(1).map(Number);
};

const parseTag = (value) => {
  const match = TAG_RE.exec(String(value).trim());
  return match === null ? null : match.slice(1).map(Number);
};

const classify = (log) => ({
  feature: FEATURE_RE.test(log),
  breaking: BREAKING_RE.test(log) || BREAKING_BODY_RE.test(log),
});

const compareVersions = (left, right) => {
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return 0;
};

const evaluate = (base, current, log) => {
  if (compareVersions(base, current) === 0) {
    return { bump: "none", failures: ["the version did not change"] };
  }
  if (compareVersions(current, base) < 0) {
    return { bump: "none", failures: [`version moves backwards: ${base} -> ${current}`] };
  }
  let bump;
  if (current[0] !== base[0]) bump = "major";
  else if (current[1] !== base[1]) bump = "minor";
  else bump = "patch";

  const evidence = classify(log);
  const failures = [];
  if (bump === "patch") {
    if (evidence.feature) {
      failures.push("patch bump contains a `feat:` commit; that is a minor release");
    }
    if (evidence.breaking) {
      failures.push("patch bump contains a breaking change; that is a major release");
    }
  } else if (bump === "minor") {
    if (!evidence.feature) {
      failures.push(
        "minor bump has no `feat:` or breaking evidence; fixes, performance and docs are patch releases",
      );
    }
    if (evidence.breaking) {
      failures.push("minor bump contains a breaking change; that is a major release");
    }
  } else if (!evidence.breaking) {
    failures.push("major bump has no `feat!:` or `BREAKING CHANGE:` evidence");
  }
  return { bump, failures };
};

const selfTest = () => {
  const cases = [
    ["patch fix", [0, 10, 0], [0, 10, 1], "fix: repair", "patch", 0],
    ["patch docs", [0, 10, 0], [0, 10, 1], "docs: guide", "patch", 0],
    ["patch performance", [0, 10, 0], [0, 10, 1], "perf: faster", "patch", 0],
    ["patch with feature", [0, 10, 0], [0, 10, 1], "feat: add tool", "patch", 1],
    ["minor with feature", [0, 10, 0], [0, 11, 0], "feat: add tool", "minor", 0],
    ["minor without feature", [0, 10, 0], [0, 11, 0], "fix: repair", "minor", 1],
    [
      "minor with explicit milestone",
      [0, 10, 0],
      [0, 11, 0],
      "fix: stabilization\n\nVersion-Bump: minor",
      "minor",
      0,
    ],
    ["major with breaking", [0, 10, 0], [1, 0, 0], "feat!: new contract", "major", 0],
    ["major without breaking", [0, 10, 0], [1, 0, 0], "feat: new tool", "major", 1],
    ["no change", [0, 10, 0], [0, 10, 0], "fix: nothing", "none", 1],
  ];
  const failures = [];
  for (const [name, base, current, log, expectedBump, expectedFailures] of cases) {
    const result = evaluate(base, current, log);
    if (result.bump !== expectedBump || result.failures.length !== expectedFailures) {
      failures.push(
        `${name}: expected ${expectedBump}/${expectedFailures}, got ${result.bump}/${result.failures.length}`,
      );
    }
  }
  if (failures.length > 0) {
    for (const failure of failures) console.error(`FAIL: ${failure}`);
    return 1;
  }
  console.log(`version policy: ${cases.length} self-check cases passed`);
  return 0;
};

const git = (args) => {
  try {
    return execFileSync("git", ["-C", REPO_ROOT, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    return { error: error.stderr?.toString().trim() || error.message };
  }
};

const main = async () => {
  const { values } = parseArgs({
    options: {
      tag: { type: "string" },
      "base-tag": { type: "string" },
      "self-test": { type: "boolean", default: false },
    },
    allowPositionals: false,
  });

  if (values["self-test"]) process.exit(selfTest());
  if (!values.tag) {
    console.error("version policy: --tag is required (or use --self-test)");
    process.exit(3);
  }

  const packageJson = JSON.parse(await readFile(path.join(REPO_ROOT, "package.json"), "utf8"));
  const current = parseVersion(packageJson.version);
  const tagVersion = parseTag(values.tag);
  if (current === null) {
    console.error("version policy: package.json has no X.Y.Z version");
    process.exit(3);
  }
  if (tagVersion === null) {
    console.error(`version policy: tag ${JSON.stringify(values.tag)} is not uvp-agents-X.Y.Z`);
    process.exit(3);
  }
  if (tagVersion.join(".") !== current.join(".")) {
    console.error(
      `version policy: tag ${values.tag} does not name package.json ${packageJson.version}`,
    );
    process.exit(1);
  }

  let baseTag = values["base-tag"];
  if (!baseTag) {
    const result = git([
      "describe",
      "--tags",
      "--abbrev=0",
      "--match",
      "uvp-agents-*",
      `${values.tag}^`,
    ]);
    if (typeof result !== "string") {
      console.error(`version policy: no previous release tag; not judged (${result.error})`);
      process.exit(3);
    }
    baseTag = result.trim();
  }
  const base = parseTag(baseTag);
  if (base === null) {
    console.error(`version policy: base tag ${JSON.stringify(baseTag)} is not uvp-agents-X.Y.Z`);
    process.exit(3);
  }

  const log = git(["log", "--no-merges", "--format=%s%n%b%x00", `${baseTag}..${values.tag}`]);
  if (typeof log !== "string") {
    console.error(`version policy: cannot read commits: ${log.error}`);
    process.exit(3);
  }
  const result = evaluate(base, current, log);
  if (result.failures.length > 0) {
    console.error(`version policy: ${baseTag} -> ${values.tag} is a ${result.bump} bump:`);
    for (const failure of result.failures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  console.log(
    `version policy: ${baseTag} -> ${values.tag} is a ${result.bump} bump with the required evidence`,
  );
};

await main();
