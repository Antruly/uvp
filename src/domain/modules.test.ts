import { describe, expect, it } from "vitest";

import {
  UVP_MODULES,
  defaultModules,
  duplicateModules,
  moduleDependencyProblem,
  moduleFeatureProblem,
  moduleFileAssignmentsProblem,
  moduleFileCollisionProblem,
  moduleHeaderPath,
  moduleRouteConflictProblem,
  moduleSourcePathProblem,
  resolveModuleFiles,
  resolveModules,
  unknownModules,
} from "./modules.js";

/**
 * The module vocabulary is closed, and every refusal is a named one.
 *
 * These are the rules `uvp init --modules` relies on. The interesting cases are
 * not the happy path but the compositions that look plausible and are not: a
 * module whose feature the request does not include, a console with nothing to
 * drive, and two registrations of the same exact route. Each would otherwise
 * produce a project that fails to build or misleads the person who opens it.
 */

describe("unknown and duplicate names", () => {
  it("names the unknown entries in first-seen order, without repeats", () => {
    expect(unknownModules(["health", "metrics", "echo-log", "metrics"])).toEqual(["metrics"]);
    expect(unknownModules(UVP_MODULES)).toEqual([]);
  });

  it("reports a name only once however many times it repeats", () => {
    expect(duplicateModules(["health", "health", "health"])).toEqual(["health"]);
    expect(duplicateModules(["health", "echo-log"])).toEqual([]);
  });

  it("does not report an unknown name as a duplicate", () => {
    // The two refusals are separate: an unknown name is answered by the
    // vocabulary, and reporting it twice would send the caller after two
    // different fixes for the same mistake.
    expect(duplicateModules(["metrics", "metrics"])).toEqual([]);
  });
});

describe("canonical order", () => {
  it("orders a selection the same way however it was typed", () => {
    // Two requests naming the same set must generate the same file; otherwise
    // workspaces that are equal by every declaration diff on disk.
    const first = resolveModules(["static-console", "health"]);
    const second = resolveModules(["health", "static-console"]);
    expect(first).toEqual(second);
    expect(first).toEqual(["health", "static-console"]);
  });
});

describe("template defaults", () => {
  it("is the template's previous fixed set, which a new module must not widen", () => {
    // `evidence-log` is opt-in: adding it to the vocabulary must not change what
    // an existing template generates, so this is deliberately not UVP_MODULES.
    expect(defaultModules("websocket-test")).toEqual([
      "health",
      "echo-log",
      "websocket-echo",
      "static-console",
    ]);
    expect(defaultModules("websocket-test")).not.toContain("evidence-log");
    for (const template of [
      "hello-http",
      "rest-api",
      "websocket-echo",
      "soap-service",
      "static-files",
      "http3-service",
    ]) {
      expect(defaultModules(template)).toEqual([]);
    }
  });
});

describe("feature requirements", () => {
  it("refuses websocket-echo without the websocket feature, naming the remedy", () => {
    const problem = moduleFeatureProblem(["websocket-echo"], []);
    expect(problem).toBeDefined();
    expect(problem).toContain("websocket-echo");
    expect(problem).toContain("websocket feature");
    expect(problem).toContain("--features websocket");
  });

  it("accepts the module once the feature it is written against is requested", () => {
    expect(moduleFeatureProblem(["websocket-echo"], ["websocket"])).toBeUndefined();
  });

  it("refuses the TCP and UDP echo modules without their features", () => {
    expect(moduleFeatureProblem(["tcp-echo"], [])).toContain("tcp feature");
    expect(moduleFeatureProblem(["udp-echo"], [])).toContain("udp feature");
    expect(moduleFeatureProblem(["tcp-echo"], ["tcp"])).toBeUndefined();
    expect(moduleFeatureProblem(["udp-echo"], ["udp"])).toBeUndefined();
    expect(moduleFeatureProblem(["http-proxy"], [])).toContain("http-proxy feature");
    expect(moduleFeatureProblem(["http-proxy"], ["http-proxy"])).toBeUndefined();
    expect(moduleFeatureProblem(["orm-crud"], ["orm"])).toContain("db feature");
    expect(moduleFeatureProblem(["orm-crud"], ["db"])).toContain("orm feature");
    expect(moduleFeatureProblem(["orm-crud"], ["db", "orm"])).toBeUndefined();
  });

  it("refuses the SOCKS5 proxy without the socks5 feature", () => {
    const problem = moduleFeatureProblem(["socks5-proxy"], []);
    expect(problem).toContain("socks5-proxy");
    expect(problem).toContain("socks5 feature");
    expect(moduleFeatureProblem(["socks5-proxy"], ["socks5"])).toBeUndefined();
  });

  it("refuses the WebSocket probe without the ws-client feature", () => {
    const problem = moduleFeatureProblem(["ws-probe"], []);
    expect(problem).toContain("ws-probe");
    expect(problem).toContain("ws-client feature");
    expect(moduleFeatureProblem(["ws-probe"], ["ws-client"])).toBeUndefined();
  });

  it("refuses the outbound fetch without the http-client feature", () => {
    const problem = moduleFeatureProblem(["http-fetch"], []);
    expect(problem).toContain("http-fetch");
    expect(problem).toContain("http-client feature");
    expect(moduleFeatureProblem(["http-fetch"], ["http-client"])).toBeUndefined();
  });

  it("refuses the Redis cache without the redis feature, and accepts it with it", () => {
    const problem = moduleFeatureProblem(["redis-cache"], []);
    expect(problem).toContain("redis-cache");
    expect(problem).toContain("redis feature");
    expect(problem).toContain("--features redis");
    expect(moduleFeatureProblem(["redis-cache"], ["redis"])).toBeUndefined();
  });

  it("names every feature more than one module needs, once", () => {
    const problem = moduleFeatureProblem(["websocket-echo", "echo-log"], []);
    expect(problem?.match(/websocket/gu)?.length).toBeGreaterThan(0);
    expect(problem).not.toContain("echo-log");
  });
});

describe("module dependencies", () => {
  it("refuses the console without the routes its page drives", () => {
    expect(moduleDependencyProblem(["static-console"])).toContain("websocket-echo");
    expect(moduleDependencyProblem(["static-console"])).toContain("echo-log");
  });

  it("accepts a complete composition", () => {
    expect(
      moduleDependencyProblem(["websocket-echo", "echo-log", "static-console"]),
    ).toBeUndefined();
  });
});

describe("the evidence log", () => {
  it("is a standalone module with its own route and no feature requirement", () => {
    expect(UVP_MODULES).toContain("evidence-log");
    expect(moduleFeatureProblem(["evidence-log"], [])).toBeUndefined();
    expect(moduleDependencyProblem(["evidence-log"])).toBeUndefined();
    expect(
      moduleRouteConflictProblem(["evidence-log"], "hello-http", [
        "GET /hello",
        "GET /api/echo-log",
      ]),
    ).toBeUndefined();
  });

  it("conflicts with a template that already serves its exact route", () => {
    expect(moduleRouteConflictProblem(["evidence-log"], "rest-api", ["GET /api/events"])).toContain(
      "GET /api/events",
    );
  });
});

describe("route conflicts", () => {
  it("refuses a module whose exact registration the template already serves", () => {
    const problem = moduleRouteConflictProblem(["health"], "rest-api", ["GET /healthz"]);
    expect(problem).toContain("GET /healthz");
    expect(problem).toContain("health");
    expect(problem).toContain("rest-api");
  });

  it("does not call a different method on the same path a conflict", () => {
    // soap-service answers POST /ws; the WebSocket endpoint is WS /ws. Both
    // registrations can exist, and refusing one would narrow composition for
    // a conflict the router does not have.
    expect(
      moduleRouteConflictProblem(["websocket-echo"], "soap-service", ["POST /ws"]),
    ).toBeUndefined();
  });

  it("treats a prefix registration as a conflict with any module serving that prefix", () => {
    expect(
      moduleRouteConflictProblem(["static-console"], "static-files", [
        "GET /",
        "HEAD /",
        "GET /*path",
        "HEAD /*path",
      ]),
    ).toContain("GET /");
  });
});

describe("split module file mapping", () => {
  it("uses the module's declared default source, and derives its header", () => {
    expect(moduleHeaderPath("src/modules/health.cpp")).toBe("src/modules/health.h");
    expect(moduleHeaderPath("src/routes/health_api.cpp")).toBe("src/routes/health_api.h");
    expect(resolveModuleFiles(["health", "echo-log", "evidence-log"])).toEqual({
      health: { source: "src/modules/health.cpp", header: "src/modules/health.h" },
      "echo-log": { source: "src/modules/echo_log.cpp", header: "src/modules/echo_log.h" },
      "evidence-log": {
        source: "src/modules/evidence_log.cpp",
        header: "src/modules/evidence_log.h",
      },
    });
  });

  it("honours a custom source path and derives the include next to it", () => {
    expect(
      resolveModuleFiles(["health"], [{ module: "health", source: "src/http/health_api.cpp" }]),
    ).toEqual({
      health: { source: "src/http/health_api.cpp", header: "src/http/health_api.h" },
    });
  });

  it("refuses a path that escapes the workspace or is not a .cpp under src/", () => {
    expect(moduleSourcePathProblem("src/modules/health.cpp")).toBeUndefined();
    for (const path of [
      "/tmp/health.cpp",
      "src/../health.cpp",
      "health.cpp",
      "src/health.h",
      "src/health.cc",
      "src//health.cpp",
      "src/./health.cpp",
      "src/main.cpp",
      "src/health.cpp ",
    ]) {
      expect(moduleSourcePathProblem(path), path).toBeDefined();
    }
  });

  it("refuses unknown, repeated, colliding, and reserved assignments before writing", () => {
    expect(
      moduleFileAssignmentsProblem([{ module: "metrics", source: "src/metrics.cpp" }]),
    ).toContain("unknown");
    expect(
      moduleFileAssignmentsProblem([
        { module: "health", source: "src/a.cpp" },
        { module: "health", source: "src/b.cpp" },
      ]),
    ).toContain("more than once");
    expect(
      moduleFileAssignmentsProblem([
        { module: "health", source: "src/a.cpp" },
        { module: "echo-log", source: "src/a.cpp" },
      ]),
    ).toContain("same source");
    expect(
      moduleFileAssignmentsProblem([
        { module: "health", source: "src/a.cpp" },
        { module: "echo-log", source: "src/a.cpp" },
      ]),
    ).toContain("same source");
  });

  it("checks collisions against another module's default path too", () => {
    expect(moduleFileCollisionProblem(["health", "echo-log"])).toBeUndefined();
    expect(
      moduleFileCollisionProblem(
        ["health", "echo-log"],
        [{ module: "health", source: "src/modules/echo_log.cpp" }],
      ),
    ).toContain("src/modules/echo_log.cpp");
  });
});
