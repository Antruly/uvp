import type { UvpFeature } from "../domain/features.js";
import {
  compareTemplateVersions,
  parseTemplatePackageVersion,
  templateVersionRequirementProblem,
} from "../domain/templatePackage.js";
import type { TemplatePackageRequires } from "../domain/templatePackage.js";

/**
 * Compatibility assessment for a template package.
 *
 * Format validation answers "is this a well-formed uvp.template/1 package?".
 * Compatibility answers a different question: "does the uvp and libuvcpp this
 * caller targets satisfy the package's `requires` block?" The two are kept in
 * separate results so a format-valid package cannot look compatible by accident.
 */

export type RequirementStatus = "satisfied" | "unmet" | "undetermined";

export interface CompatibilityRequirement {
  readonly requirement: "requires.uvp" | "requires.libuvcpp" | "requires.features";
  readonly status: RequirementStatus;
  readonly detail: string;
}

export interface CompatibilityFeature {
  readonly feature: UvpFeature;
  readonly status: RequirementStatus;
  readonly note?: string;
}

export interface CompatibilityTarget {
  readonly uvpVersion: string;
  readonly libuvcppFound: boolean;
  readonly libuvcppVersion?: string;
  readonly libuvcppNote?: string;
  readonly features: readonly CompatibilityFeature[];
}

export interface CompatibilityResult {
  readonly assessed: true;
  readonly verdict: "compatible" | "incompatible" | "undetermined" | "not_declared";
  readonly uvp_version: string;
  readonly libuvcpp_version?: string;
  readonly requirements: readonly CompatibilityRequirement[];
  readonly limitations: readonly string[];
}

/** True when `actual` satisfies a whitespace-separated comparator set. */
export const versionSatisfies = (requirement: string, actual: string): boolean | undefined => {
  if (templateVersionRequirementProblem(requirement) !== undefined) return undefined;
  if (parseTemplatePackageVersion(actual) === undefined) return undefined;
  for (const comparator of requirement.trim().split(/\s+/u)) {
    const match = /^(>=|<=|>|<|=)?(.*)$/u.exec(comparator);
    if (match === null) return undefined;
    const operator = match[1] ?? "=";
    const wanted = match[2] ?? "";
    if (parseTemplatePackageVersion(wanted) === undefined) return undefined;
    const order = compareTemplateVersions(actual, wanted);
    const ok =
      operator === ">="
        ? order >= 0
        : operator === "<="
          ? order <= 0
          : operator === ">"
            ? order > 0
            : operator === "<"
              ? order < 0
              : order === 0;
    if (!ok) return false;
  }
  return true;
};

const combineVerdicts = (
  requirements: readonly CompatibilityRequirement[],
): CompatibilityResult["verdict"] => {
  if (requirements.length === 0) return "not_declared";
  if (requirements.some((entry) => entry.status === "unmet")) return "incompatible";
  if (requirements.some((entry) => entry.status === "undetermined")) return "undetermined";
  return "compatible";
};

/**
 * Assess one package's `requires` against a target.
 *
 * A feature that was not part of the doctor request is `undetermined`, never
 * assumed satisfied because its name is in the vocabulary.
 */
export const assessTemplateCompatibility = (
  requires: TemplatePackageRequires | undefined,
  target: CompatibilityTarget,
): CompatibilityResult => {
  const requirements: CompatibilityRequirement[] = [];
  const limitations: string[] = [
    "Compatibility checks requirements only; it does not compile or run the package.",
  ];

  if (requires?.uvp !== undefined) {
    const satisfied = versionSatisfies(requires.uvp, target.uvpVersion);
    if (satisfied === undefined) {
      requirements.push({
        requirement: "requires.uvp",
        status: "undetermined",
        detail: `cannot compare '${requires.uvp}' with uvp ${target.uvpVersion}`,
      });
    } else {
      requirements.push({
        requirement: "requires.uvp",
        status: satisfied ? "satisfied" : "unmet",
        detail: `requires ${requires.uvp}; running uvp ${target.uvpVersion}`,
      });
    }
  }

  if (requires?.libuvcpp !== undefined) {
    if (!target.libuvcppFound) {
      requirements.push({
        requirement: "requires.libuvcpp",
        status: "undetermined",
        detail:
          `requires ${requires.libuvcpp}; no libuvcpp install was discovered` +
          (target.libuvcppNote === undefined ? "" : ` (${target.libuvcppNote})`),
      });
    } else if (target.libuvcppVersion === undefined) {
      requirements.push({
        requirement: "requires.libuvcpp",
        status: "undetermined",
        detail: `requires ${requires.libuvcpp}; the discovered libuvcpp reported no version`,
      });
    } else {
      const satisfied = versionSatisfies(requires.libuvcpp, target.libuvcppVersion);
      if (satisfied === undefined) {
        requirements.push({
          requirement: "requires.libuvcpp",
          status: "undetermined",
          detail: `cannot compare '${requires.libuvcpp}' with libuvcpp ${target.libuvcppVersion}`,
        });
      } else {
        requirements.push({
          requirement: "requires.libuvcpp",
          status: satisfied ? "satisfied" : "unmet",
          detail: `requires ${requires.libuvcpp}; installed libuvcpp ${target.libuvcppVersion}`,
        });
      }
    }
  }

  if (requires?.features !== undefined && requires.features.length > 0) {
    const featureVerdicts = requires.features.map((feature): RequirementStatus => {
      const found = target.features.find((entry) => entry.feature === feature);
      return found === undefined ? "undetermined" : found.status;
    });
    const status: RequirementStatus = featureVerdicts.includes("unmet")
      ? "unmet"
      : featureVerdicts.includes("undetermined")
        ? "undetermined"
        : "satisfied";
    requirements.push({
      requirement: "requires.features",
      status,
      detail: `requires ${requires.features.join(", ") || "(none)"}`,
    });
  }

  return {
    assessed: true,
    verdict: combineVerdicts(requirements),
    uvp_version: target.uvpVersion,
    ...(target.libuvcppVersion === undefined ? {} : { libuvcpp_version: target.libuvcppVersion }),
    requirements,
    limitations,
  };
};
