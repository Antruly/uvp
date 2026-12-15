import { createHash } from "node:crypto";
import { readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  DEFAULT_TEMPLATE_PACKAGE_LIMITS,
  templatePackagePathProblem,
  type TemplatePackageFile,
  type TemplatePackageLimits,
} from "../domain/templatePackage.js";
import { validateTemplatePackage } from "../domain/templatePackageManifest.js";

/**
 * Recompute the `files[]` declaration of a template package from its `files/`
 * tree.
 *
 * This is deliberately a manifest-only operation: it reads the package's
 * `template.json` and source bytes, validates the resulting manifest with the
 * same reader `uvp template validate` uses, and writes only `template.json`.
 * It never executes package content or touches the store.
 */

export interface TemplatePackResult {
  readonly changed: boolean;
  readonly stale: boolean;
  readonly written: boolean;
  readonly files: readonly TemplatePackageFile[];
  readonly problems: readonly string[];
}

const walkFiles = async (
  root: string,
  relativeDir: string,
  out: TemplatePackageFile[],
  problems: string[],
  limits: TemplatePackageLimits,
): Promise<void> => {
  const directory = relativeDir === "" ? root : path.join(root, ...relativeDir.split("/"));
  const entries = await readdir(directory, { withFileTypes: true });
  entries.sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));
  for (const entry of entries) {
    const relative = relativeDir === "" ? entry.name : `${relativeDir}/${entry.name}`;
    const absolute = path.join(root, ...relative.split("/"));
    if (entry.isSymbolicLink()) {
      problems.push(`${relative}: symlinks are not allowed in a package`);
      continue;
    }
    if (entry.isDirectory()) {
      await walkFiles(root, relative, out, problems, limits);
      continue;
    }
    if (!entry.isFile()) {
      problems.push(`${relative}: only regular files are allowed in a package`);
      continue;
    }
    const pathProblem = templatePackagePathProblem(relative, limits);
    if (pathProblem !== undefined) {
      problems.push(`${relative}: ${pathProblem}`);
      continue;
    }
    const bytes = await readFile(absolute);
    if (bytes.length > limits.maxFileBytes) {
      problems.push(`${relative}: is larger than ${String(limits.maxFileBytes)} bytes`);
      continue;
    }
    out.push({
      path: relative,
      digest: `sha256:${createHash("sha256").update(bytes).digest("hex")}`,
      bytes: bytes.length,
    });
  }
};

const sameFiles = (
  left: readonly TemplatePackageFile[],
  right: readonly TemplatePackageFile[],
): boolean => {
  if (left.length !== right.length) return false;
  const sortedLeft = [...left].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const sortedRight = [...right].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return sortedLeft.every((entry, index) => {
    const other = sortedRight[index];
    return (
      other !== undefined &&
      entry.path === other.path &&
      entry.digest === other.digest &&
      entry.bytes === other.bytes
    );
  });
};

export const packTemplatePackage = async (
  sourceDir: string,
  options: { readonly check?: boolean; readonly limits?: TemplatePackageLimits } = {},
): Promise<TemplatePackResult> => {
  const root = path.resolve(sourceDir);
  const manifestPath = path.join(root, "template.json");
  const limits = options.limits ?? DEFAULT_TEMPLATE_PACKAGE_LIMITS;
  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    throw new Error(
      `cannot read ${manifestPath}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error(`${manifestPath} must contain a JSON object`);
  }
  const manifest = raw as Record<string, unknown>;
  const filesDir = path.join(root, "files");
  const problems: string[] = [];
  const files: TemplatePackageFile[] = [];
  try {
    await walkFiles(filesDir, "", files, problems, limits);
  } catch (error) {
    throw new Error(
      `cannot read ${filesDir}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  if (files.length > limits.maxFiles) {
    problems.push(`files contains more than ${String(limits.maxFiles)} files`);
  }
  const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
  if (totalBytes > limits.maxTotalBytes) {
    problems.push(`files contains more than ${String(limits.maxTotalBytes)} bytes`);
  }
  const declared = Array.isArray(manifest["files"])
    ? (manifest["files"] as TemplatePackageFile[])
    : [];
  const changed = !sameFiles(declared, files);
  const updated = { ...manifest, files };
  const validation = validateTemplatePackage({ manifest: updated, limits });
  for (const problem of validation.problems) {
    problems.push(`${problem.location}: ${problem.message}`);
  }
  const stale = changed;
  const written = options.check !== true && problems.length === 0 && changed;
  if (written) {
    await writeFile(`${manifestPath}.tmp`, `${JSON.stringify(updated, null, 2)}\n`, "utf8");
    await rename(`${manifestPath}.tmp`, manifestPath);
  }
  return { changed, stale, written, files, problems };
};
