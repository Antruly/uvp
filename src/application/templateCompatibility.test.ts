import { describe, expect, it } from "vitest";

import { assessTemplateCompatibility, versionSatisfies } from "./templateCompatibility.js";

describe("template version requirements", () => {
  it("evaluates comparator sets and exact versions", () => {
    expect(versionSatisfies(">=0.4.0", "0.10.1")).toBe(true);
    expect(versionSatisfies(">=1.7.0 <2.0.0", "1.15.1")).toBe(true);
    expect(versionSatisfies(">=1.7.0 <2.0.0", "2.0.0")).toBe(false);
    expect(versionSatisfies(">1.9.1", "1.9.1")).toBe(false);
    expect(versionSatisfies("=1.7.0", "1.7.0")).toBe(true);
    expect(versionSatisfies("not-a-range", "1.7.0")).toBeUndefined();
  });
});

describe("template package compatibility", () => {
  it("reports not_declared when no requirements exist", () => {
    const result = assessTemplateCompatibility(undefined, {
      uvpVersion: "0.10.1",
      libuvcppFound: true,
      libuvcppVersion: "1.15.1",
      features: [],
    });
    expect(result.verdict).toBe("not_declared");
    expect(result.requirements).toEqual([]);
  });

  it("reports compatible when versions and features are satisfied", () => {
    const result = assessTemplateCompatibility(
      { uvp: ">=0.4.0", libuvcpp: ">=1.9.1 <2.0.0", features: ["websocket"] },
      {
        uvpVersion: "0.10.1",
        libuvcppFound: true,
        libuvcppVersion: "1.15.1",
        features: [{ feature: "websocket", status: "satisfied" }],
      },
    );
    expect(result.verdict).toBe("compatible");
    expect(result.libuvcpp_version).toBe("1.15.1");
    expect(result.requirements.map((entry) => entry.status)).toEqual([
      "satisfied",
      "satisfied",
      "satisfied",
    ]);
  });

  it("reports unmet for a version or feature the target lacks", () => {
    const result = assessTemplateCompatibility(
      { uvp: ">=99.0.0", features: ["tls"] },
      {
        uvpVersion: "0.10.1",
        libuvcppFound: true,
        libuvcppVersion: "1.15.1",
        features: [{ feature: "tls", status: "unmet" }],
      },
    );
    expect(result.verdict).toBe("incompatible");
    expect(result.requirements[0]?.status).toBe("unmet");
    expect(result.requirements[1]?.status).toBe("unmet");
  });

  it("reports undetermined when no libuvcpp was discovered", () => {
    const result = assessTemplateCompatibility(
      { libuvcpp: ">=1.7.0", features: ["db"] },
      {
        uvpVersion: "0.10.1",
        libuvcppFound: false,
        libuvcppNote: "no install found",
        features: [{ feature: "db", status: "undetermined", note: "no install found" }],
      },
    );
    expect(result.verdict).toBe("undetermined");
    expect(result.requirements[0]?.status).toBe("undetermined");
    expect(result.requirements[0]?.detail).toContain("no libuvcpp install");
  });
});
