import { describe, expect, it } from "vitest";

import { UVP_FEATURES } from "../domain/features.js";
import {
  DEFAULT_TEMPLATE_PACKAGE_LIMITS,
  TEMPLATE_PACKAGE_ROUTE_METHODS,
  TEMPLATE_PACKAGE_SCHEMA,
} from "../domain/templatePackage.js";
import { templateContract } from "./templateContract.js";

describe("the machine-readable template contract", () => {
  it("uses the same vocabulary and limits as the validator", () => {
    const contract = templateContract("0.10.1");
    expect(contract.schema).toBe(TEMPLATE_PACKAGE_SCHEMA);
    expect(contract.uvp_version).toBe("0.10.1");
    expect(contract.features).toEqual([...UVP_FEATURES]);
    expect(contract.features).toContain("capi");
    expect(contract.features).toContain("redis");
    expect(contract.features).toContain("db-mongodb");
    expect(contract.placeholders).toEqual(["project.name", "project.port", "features"]);
    expect(contract.limits).toEqual(DEFAULT_TEMPLATE_PACKAGE_LIMITS);
    expect(contract.route_methods).toEqual([...TEMPLATE_PACKAGE_ROUTE_METHODS]);
    expect(contract.module_layouts).toEqual(["single", "split"]);
    expect(contract.commands).toContain("contract");
  });

  it("serializes deterministically for the same input", () => {
    expect(JSON.stringify(templateContract("0.10.1"))).toBe(
      JSON.stringify(templateContract("0.10.1")),
    );
  });
});
