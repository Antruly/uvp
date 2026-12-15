import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  DB_DRIVERS,
  checkDeclaredDbDriver,
  dbDriverCmakeOption,
  dbDriverConfigSymbol,
  dbSchemeOf,
  isDbScheme,
  resolveDbDriver,
} from "./dbDrivers.js";

describe("database driver preflight", () => {
  it("recognises libuvcpp connection-string schemes", () => {
    expect(dbSchemeOf("sqlite://app.db")).toBe("sqlite");
    expect(dbSchemeOf("mysql://user:pw@127.0.0.1/app")).toBe("mysql");
    expect(dbSchemeOf("postgres://user:pw@127.0.0.1/app")).toBe("postgres");
    expect(dbSchemeOf("postgresql://user:pw@127.0.0.1/app")).toBe("postgres");
    expect(dbSchemeOf("odbc:?Driver=SQLite3;Database=x.db")).toBe("odbc");
    expect(dbSchemeOf("oracle://user:pw@host/app")).toBe("oracle");
    expect(dbSchemeOf("not-a-url")).toBeUndefined();
  });

  it("lets SQLite and an empty URL through without a client library", () => {
    expect(resolveDbDriver(undefined, {})).toEqual({
      ok: true,
      scheme: "sqlite",
      source: "sqlite",
    });
    expect(resolveDbDriver("", {})).toEqual({ ok: true, scheme: "sqlite", source: "sqlite" });
    expect(resolveDbDriver("sqlite://app.db", {})).toEqual({
      ok: true,
      scheme: "sqlite",
      source: "sqlite",
    });
  });

  it("uses an explicit UVCPP_DB_*_LIBRARY path when it exists", () => {
    const dir = mkdtempSync(join(tmpdir(), "uvp-db-driver-"));
    const library = join(dir, "libmysqlclient.so");
    writeFileSync(library, "stub");
    const result = resolveDbDriver("mysql://u:p@127.0.0.1/app", {
      UVCPP_DB_MYSQL_LIBRARY: library,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.source).toBe("env");
      expect(result.envVar).toBe("UVCPP_DB_MYSQL_LIBRARY");
    }
  });

  it("refuses an explicit library path that does not exist", () => {
    const result = resolveDbDriver("postgres://u:p@127.0.0.1/app", {
      UVCPP_DB_PGSQL_LIBRARY: "/definitely/not/here/libpq.so",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.source).toBe("missing");
      expect(result.envVar).toBe("UVCPP_DB_PGSQL_LIBRARY");
      expect(result.message).toContain("does not exist");
      expect(result.action).toContain("UVCPP_DB_PGSQL_LIBRARY");
    }
  });

  it("refuses MongoDB without both mongoc and bson unless both env vars are set", () => {
    const missing = resolveDbDriver("mongodb://127.0.0.1/app", { PATH: "" });
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.action).toContain("UVCPP_DB_MONGOC_LIBRARY");
      expect(missing.action).toContain("UVCPP_DB_BSON_LIBRARY");
    }
    const viaEnv = resolveDbDriver("mongodb://127.0.0.1/app", {
      UVCPP_DB_MONGOC_LIBRARY: "libmongoc-1.0.so.0",
      UVCPP_DB_BSON_LIBRARY: "libbson-1.0.so.0",
    });
    expect(viaEnv.ok).toBe(true);
    if (viaEnv.ok) expect(viaEnv.source).toBe("env");
  });
});

describe("declared db_driver contract", () => {
  it("lists every driver and maps it to its config symbol and CMake option", () => {
    expect([...DB_DRIVERS]).toEqual(["sqlite", "mysql", "postgres", "odbc", "oracle", "mongodb"]);
    for (const driver of DB_DRIVERS) {
      expect(isDbScheme(driver)).toBe(true);
      expect(dbDriverConfigSymbol(driver)).toMatch(/^UVCPP_DB_[A-Z]+_ENABLE$/u);
      expect(dbDriverCmakeOption(driver)).toMatch(/^UVCPP_ENABLE_DB_[A-Z]+$/u);
    }
    expect(dbDriverConfigSymbol("oracle")).toBe("UVCPP_DB_ORACLE_ENABLE");
    expect(dbDriverCmakeOption("oracle")).toBe("UVCPP_ENABLE_DB_ORACLE");
    expect(isDbScheme("postgresql")).toBe(true);
    expect(isDbScheme("bogus")).toBe(false);
  });

  it("accepts a matching URL and one normalized alias", () => {
    expect(checkDeclaredDbDriver(undefined, undefined)).toEqual({
      ok: true,
      scheme: "sqlite",
    });
    expect(checkDeclaredDbDriver("mysql", "mysql://u:p@127.0.0.1/app")).toEqual({
      ok: true,
      scheme: "mysql",
    });
    expect(checkDeclaredDbDriver("postgres", "postgresql://u:p@127.0.0.1/app")).toEqual({
      ok: true,
      scheme: "postgres",
    });
    expect(checkDeclaredDbDriver("sqlite", undefined)).toEqual({ ok: true, scheme: "sqlite" });
  });

  it("names both drivers when the URL disagrees with the declaration", () => {
    const result = checkDeclaredDbDriver("mysql", "postgres://u:p@127.0.0.1/app");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.scheme).toBe("postgres");
      expect(result.message).toContain("mysql");
      expect(result.message).toContain("postgres");
    }
  });

  it("refuses an unset URL for a non-SQLite driver instead of falling back", () => {
    for (const url of [undefined, "", "   "]) {
      const result = checkDeclaredDbDriver("mysql", url);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.message).toContain("mysql");
        expect(result.message).toContain("sqlite");
      }
    }
  });
});
