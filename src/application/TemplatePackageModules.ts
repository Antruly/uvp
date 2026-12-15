import { Buffer } from "node:buffer";

import { UvpFailure } from "../domain/errors.js";
import {
  UVP_MODULES,
  isUvpModule,
  moduleHeaderPath,
  moduleSourcePathProblem,
  resolveModules,
  type UvpModule,
  type UvpModuleFileAssignment,
  type UvpModuleFileMap,
} from "../domain/modules.js";
import type { StoredTemplatePackageFile, StoredTemplatePackageSource } from "./TemplateStore.js";

/**
 * The module map a package carries in its own `uvp.json`.
 *
 * A template package owns its source tree, so `uvp.template/1` does not carry a
 * module schema. The workspace manifest already records a split layout and the
 * resolved module files, and that file is part of the package's declared
 * `files[]`; reading it here keeps the package format closed while giving a
 * package made from a split workspace the same override semantics as a built-in
 * template.
 *
 * The map is deliberately limited to the module vocabulary `uvp` already
 * knows. A package-defined name would need a contract enum change and a second
 * meaning for `modules`, which this increment does not attempt.
 */

export type PackageModuleFiles = Readonly<Partial<Record<UvpModule, UvpModuleFileMap>>>;

const MANIFEST_FILE = "uvp.json";
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const packageDefect = (message: string, remediation: string): UvpFailure =>
  new UvpFailure({
    code: "invalid_request",
    message,
    remediation: { action: remediation },
  });

const textOf = (bytes: Uint8Array): string | undefined => {
  try {
    return decoder.decode(bytes);
  } catch {
    return undefined;
  }
};

const fileAt = (
  source: StoredTemplatePackageSource,
  path: string,
): StoredTemplatePackageFile | undefined => source.files.find((file) => file.path === path);

/**
 * Read the package's `uvp.json` module map.
 *
 * `undefined` means the package did not declare a split layout. A package that
 * declares one but has a malformed map is refused rather than treated as a
 * package without modules: the author wrote the field, and silently ignoring it
 * would produce a tree that disagrees with the file shipped beside it.
 */
export const packageModuleFilesOf = (
  source: StoredTemplatePackageSource,
  values: { readonly name: string; readonly port: number },
): PackageModuleFiles | undefined => {
  const manifest = fileAt(source, MANIFEST_FILE);
  if (manifest === undefined) return undefined;
  const rawText = textOf(manifest.bytes);
  if (rawText === undefined) {
    throw packageDefect(
      "The package's uvp.json is not UTF-8 text, so its module map cannot be read.",
      "Replace uvp.json in the package with a JSON text file, then import it again.",
    );
  }
  // A package's uvp.json is a template file: placeholders are legal in it, so
  // parse the substituted text rather than the raw bytes (port is unquoted).
  const text = rawText
    .replaceAll("{{project.name}}", values.name)
    .replaceAll("{{project.port}}", String(values.port))
    .replaceAll("{{features}}", (source.package.requires?.features ?? []).join(","));
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw packageDefect(
      "The package's uvp.json is not valid JSON.",
      "Fix uvp.json in the package, then import it again.",
    );
  }
  if (!isRecord(parsed)) {
    throw packageDefect(
      "The package's uvp.json must contain a JSON object.",
      "Fix uvp.json in the package, then import it again.",
    );
  }
  if (parsed["module_layout"] !== "split") return undefined;
  const raw = parsed["module_files"];
  if (!isRecord(raw)) {
    throw packageDefect(
      "The package's uvp.json says module_layout is split but does not carry module_files.",
      "Regenerate the package from a split workspace, or remove module_layout.",
    );
  }
  const files: Partial<Record<UvpModule, UvpModuleFileMap>> = {};
  for (const [name, value] of Object.entries(raw)) {
    if (!isUvpModule(name)) {
      throw packageDefect(
        `The package's uvp.json names unknown application module '${name}' in module_files.`,
        `Use one of ${UVP_MODULES.join(", ")}, or remove the entry.`,
      );
    }
    if (!isRecord(value)) {
      throw packageDefect(
        `The package's uvp.json module_files.${name} must be an object with source and header.`,
        "Regenerate the package from a split workspace.",
      );
    }
    const sourcePath = value["source"];
    const headerPath = value["header"];
    if (typeof sourcePath !== "string" || typeof headerPath !== "string") {
      throw packageDefect(
        `The package's uvp.json module_files.${name} must carry string source and header paths.`,
        "Regenerate the package from a split workspace.",
      );
    }
    const problem = moduleSourcePathProblem(sourcePath);
    if (problem !== undefined) {
      throw packageDefect(
        `The package's uvp.json module_files.${name}.source ${problem}.`,
        "Regenerate the package from a split workspace with a valid module source path.",
      );
    }
    if (headerPath !== moduleHeaderPath(sourcePath)) {
      throw packageDefect(
        `The package's uvp.json module_files.${name}.header must be ${moduleHeaderPath(sourcePath)}.`,
        "Regenerate the package from a split workspace.",
      );
    }
    if (fileAt(source, sourcePath) === undefined || fileAt(source, headerPath) === undefined) {
      throw packageDefect(
        `The package's uvp.json declares ${sourcePath} and ${headerPath}, but the package does not ship both files.`,
        "Regenerate the package from the split workspace that contains both files.",
      );
    }
    files[name] = { source: sourcePath, header: headerPath };
  }
  return files;
};

/** The resolved map, in canonical module order, with caller overrides applied. */
export const resolvePackageModuleFiles = (
  declared: PackageModuleFiles,
  assignments: readonly UvpModuleFileAssignment[] = [],
): PackageModuleFiles => {
  const overrides = new Map<string, string>();
  for (const assignment of assignments) overrides.set(assignment.module, assignment.source);
  const files: Partial<Record<UvpModule, UvpModuleFileMap>> = {};
  for (const module of resolveModules(Object.keys(declared) as UvpModule[])) {
    const fallback = declared[module];
    if (fallback === undefined) continue;
    const source = overrides.get(module) ?? fallback.source;
    files[module] = { source, header: moduleHeaderPath(source) };
  }
  return files;
};

/**
 * Why these package module overrides cannot be written, or `undefined`.
 *
 * This repeats the built-in rules rather than calling
 * `moduleFileAssignmentsProblem`: that function rejects a module name outside
 * the built-in vocabulary, which is the same rule here, but its error text says
 * `--module-file` names an unknown application module even when the package's
 * own map is the thing that is missing. The checks are otherwise identical:
 * known name, one assignment per module, a legal workspace path, and no two
 * modules on one source or header.
 */
export const packageModuleFileProblem = (
  declared: PackageModuleFiles,
  assignments: readonly UvpModuleFileAssignment[],
): string | undefined => {
  const seen = new Set<string>();
  for (const assignment of assignments) {
    if (!isUvpModule(assignment.module) || declared[assignment.module] === undefined) {
      return (
        `--module-file names ${assignment.module}, which the package does not declare in ` +
        "uvp.json module_files."
      );
    }
    if (seen.has(assignment.module)) {
      return `--module-file names ${assignment.module} more than once; one module writes one source file.`;
    }
    seen.add(assignment.module);
    const problem = moduleSourcePathProblem(assignment.source);
    if (problem !== undefined) {
      return `--module-file ${assignment.module}=${assignment.source} ${problem}.`;
    }
  }
  const resolved = resolvePackageModuleFiles(declared, assignments);
  const sources = new Map<string, UvpModule>();
  const headers = new Map<string, UvpModule>();
  for (const module of resolveModules(Object.keys(resolved) as UvpModule[])) {
    const file = resolved[module];
    if (file === undefined) continue;
    const sourceOwner = sources.get(file.source);
    if (sourceOwner !== undefined) {
      return `the ${sourceOwner} and ${module} modules would both write ${file.source}.`;
    }
    const headerOwner = headers.get(file.header);
    if (headerOwner !== undefined) {
      return `the ${headerOwner} and ${module} modules would both write ${file.header}.`;
    }
    sources.set(file.source, module);
    headers.set(file.header, module);
  }
  return undefined;
};

/**
 * Apply module path overrides to a package's files.
 *
 * A package that declares a split module map is expected to reference the
 * declared paths in its own main/CMake files, exactly as the built-in split
 * renderer does. The rewrite is textual and exact: the old source, the old
 * header, and the header's `src/`-relative spelling are replaced in every UTF-8
 * file. A binary file is copied byte-for-byte; a path that appears only inside
 * an image is not a source reference and rewriting it would corrupt the image.
 *
 * The declared files are renamed in the output. The caller has already checked
 * collisions against the package tree and the resolved map.
 */
export const rewritePackageModuleFiles = (
  files: readonly StoredTemplatePackageFile[],
  declared: PackageModuleFiles,
  resolved: PackageModuleFiles,
): readonly StoredTemplatePackageFile[] => {
  const replacements: { old: string; next: string }[] = [];
  for (const module of resolveModules(Object.keys(declared) as UvpModule[])) {
    const before = declared[module];
    const after = resolved[module];
    if (before === undefined || after === undefined) continue;
    if (before.source === after.source && before.header === after.header) continue;
    replacements.push({ old: before.source, next: after.source });
    replacements.push({ old: before.header, next: after.header });
    // `main.cpp` includes the package header relative to the CMake include
    // root, normally `src/`. Replacing the full path above does not reach that
    // spelling, so replace the root-relative form too.
    const beforeInclude = before.header.replace(/^src\//u, "");
    const afterInclude = after.header.replace(/^src\//u, "");
    if (beforeInclude !== before.header) {
      replacements.push({ old: beforeInclude, next: afterInclude });
    }
  }

  const rewritten: StoredTemplatePackageFile[] = [];
  for (const file of files) {
    const text = textOf(file.bytes);
    let nextPath = file.path;
    for (const replacement of replacements) {
      if (nextPath === replacement.old) nextPath = replacement.next;
    }
    if (text === undefined) {
      rewritten.push({ path: nextPath, bytes: file.bytes });
      continue;
    }
    let nextText = text;
    for (const replacement of replacements) {
      nextText = nextText.replaceAll(replacement.old, replacement.next);
    }
    rewritten.push({ path: nextPath, bytes: Buffer.from(nextText, "utf8") });
  }
  return rewritten;
};
