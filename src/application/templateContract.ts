import { PACKAGE_VERSION } from "../generatedPackageMetadata.js";
import { UVP_FEATURES } from "../domain/features.js";
import {
  DEFAULT_TEMPLATE_PACKAGE_LIMITS,
  TEMPLATE_PACKAGE_ROUTE_METHODS,
  TEMPLATE_PACKAGE_SCHEMA,
  TEMPLATE_PACKAGE_VARIABLES,
} from "../domain/templatePackage.js";

/**
 * The machine-readable template contract.
 *
 * The registry (`Antruly/uvp-templates`) keeps a snapshot of the package
 * vocabulary so its structural preflight can run without a network or an
 * installed uvp. This document is the source that snapshot is checked against:
 * one deterministic object built from the same constants the validator uses, so
 * a feature added here cannot be silently missing from the registry.
 *
 * It deliberately contains no package data, no filesystem reads, and no
 * network: it is the format contract only.
 */
export interface TemplateContract {
  readonly schema: typeof TEMPLATE_PACKAGE_SCHEMA;
  readonly uvp_version: string;
  readonly features: readonly string[];
  readonly placeholders: readonly string[];
  readonly limits: typeof DEFAULT_TEMPLATE_PACKAGE_LIMITS;
  readonly route_methods: readonly string[];
  readonly module_layouts: readonly string[];
  readonly commands: readonly string[];
}

export const templateContract = (uvpVersion: string = PACKAGE_VERSION): TemplateContract => ({
  schema: TEMPLATE_PACKAGE_SCHEMA,
  uvp_version: uvpVersion,
  features: [...UVP_FEATURES],
  // `name` and `port` are the variable names; the placeholders a package writes
  // in files/ are the namespaced spellings plus `features`, which is derived
  // from requires.features rather than declared as a variable.
  placeholders: [
    ...TEMPLATE_PACKAGE_VARIABLES.map((variable) => `project.${variable}`),
    "features",
  ],
  limits: { ...DEFAULT_TEMPLATE_PACKAGE_LIMITS },
  route_methods: [...TEMPLATE_PACKAGE_ROUTE_METHODS],
  module_layouts: ["single", "split"],
  commands: [
    "search",
    "get",
    "fetch",
    "registry",
    "validate",
    "import",
    "export",
    "remove",
    "contract",
    "pack",
    "init",
  ],
});
