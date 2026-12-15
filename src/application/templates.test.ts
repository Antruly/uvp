import { describe, expect, it } from "vitest";

import { TEMPLATE_IDS, renderTemplate, templateRoutes } from "./templates.js";
import type { TemplateId } from "./templates.js";
import type { UvpEventPayloadPolicy } from "../domain/eventPayloadPolicy.js";
import { UVP_FEATURES } from "../domain/features.js";
import type { UvpFeature } from "../domain/features.js";
import { UVP_FRONTENDS, type UvpFrontend, type UvpFrontendSelection } from "../domain/frontends.js";
import type { UvpModule } from "../domain/modules.js";

/**
 * What a generated workspace says, and what the code it writes actually does.
 *
 * A workspace's `uvp.json` names the libuvcpp modules it needs, and `uvp doctor
 * --workspace` is asked about that list. So the list is a claim, and the test
 * here is the one that keeps it from being a claim with nothing behind it: a
 * feature that changes nothing in the generated C++ is a build requirement, and
 * a feature that does change it is a protocol the service speaks.
 *
 * `http2` is the first feature in the second category. It is checked here rather
 * than in the lane that builds a real service because the question — does the
 * requested feature reach the generated source at all — is a question about a
 * string, and the lane that compiles takes minutes to answer it.
 */

const render = (template: TemplateId, features: readonly UvpFeature[]): string => {
  const files = renderTemplate(template, { name: "svc", port: 8080, features });
  const main = files.find((file) => file.path === "src/main.cpp");
  if (main === undefined) throw new Error(`${template} produced no src/main.cpp`);
  return main.content;
};

const manifest = (
  template: TemplateId,
  features: readonly UvpFeature[],
): Record<string, unknown> => {
  const files = renderTemplate(template, { name: "svc", port: 8080, features });
  const file = files.find((entry) => entry.path === "uvp.json");
  if (file === undefined) throw new Error(`${template} produced no uvp.json`);
  return JSON.parse(file.content) as Record<string, unknown>;
};

const cmakeLists = (template: TemplateId, features: readonly UvpFeature[]): string => {
  const files = renderTemplate(template, { name: "svc", port: 8080, features });
  const file = files.find((entry) => entry.path === "CMakeLists.txt");
  if (file === undefined) throw new Error(`${template} produced no CMakeLists.txt`);
  return file.content;
};

describe("the generated CMake tells MSVC what character set the sources use", () => {
  it.each(TEMPLATE_IDS)("%s compiles its UTF-8 sources on a non-UTF-8 code page", (template) => {
    // MSVC decodes a source without a BOM in the system code page. On a Chinese
    // Windows install that is 936/GBK, so a UTF-8 source with Chinese comments or
    // string literals is decoded as GBK and fails to compile. `/utf-8` is the
    // switch that makes the bytes mean what this writer wrote.
    const cmake = cmakeLists(template, template === "http3-service" ? ["tls", "http3"] : []);
    expect(cmake).toContain("/permissive- /utf-8");
  });

  it("keeps the MSVC switch out of the GCC and Clang branch", () => {
    // The file has other if/else pairs (the libuvcpp discovery route is one), so
    // split from the compiler branch rather than from the first `else()`.
    const cmake = cmakeLists("hello-http", []);
    const compilerBranch = cmake.indexOf("if (MSVC)");
    expect(compilerBranch).toBeGreaterThanOrEqual(0);
    const [msvcBranch = "", otherBranch = ""] = cmake.slice(compilerBranch).split("else()");
    expect(msvcBranch).toContain("/utf-8");
    expect(otherBranch).toContain("target_compile_options(svc PRIVATE -Wall -Wextra -Wpedantic)");
    expect(otherBranch).not.toContain("/utf-8");
  });
});

describe("the generated CMake makes indirect dependencies resolvable on Linux", () => {
  it.each(TEMPLATE_IDS)("%s asks the linker for the transitive tag", (template) => {
    // glibc reads a dependency's own dependencies from that library's DT_RUNPATH,
    // not the executable's, so a prebuilt libuvcpp.so needing a sibling such as
    // libllhttp.so fails to start even though the executable's RUNPATH names the
    // directory holding both. DT_RPATH is inherited down that search; asking for
    // it is what makes the generated binary start.
    const cmake = cmakeLists(template, template === "http3-service" ? ["tls", "http3"] : []);
    expect(cmake).toContain('if(CMAKE_SYSTEM_NAME STREQUAL "Linux")');
    expect(cmake).toContain('"LINKER:--disable-new-dtags"');
  });

  it("applies the option to the executable, inside the Linux condition", () => {
    const cmake = cmakeLists("hello-http", []);
    const start = cmake.indexOf('if(CMAKE_SYSTEM_NAME STREQUAL "Linux")');
    expect(start).toBeGreaterThanOrEqual(0);
    const block = cmake.slice(start, cmake.indexOf("endif()", start));
    expect(block).toContain('target_link_options(svc PRIVATE "LINKER:--disable-new-dtags")');
  });
});

/**
 * Every template that starts a `uvcpp_web_app` — which is no longer all of them.
 *
 * `http3-service` is written against the plain `uvcpp_http_server`, because the
 * web-app layer's stream-claim hook is refused by the h3 leg and a request that
 * reaches one is answered 500 rather than routed. Every assertion in the two
 * blocks below is about a `uvcpp_web_app` method, so looping the h3 template in
 * would assert that it calls functions it must not call. Leaving it out and
 * saying nothing would be worse in the other direction — it is the one template
 * with a transport the others do not have — so it has its own block underneath.
 */
const WEB_TEMPLATES: readonly TemplateId[] = TEMPLATE_IDS.filter(
  (template) => template !== "http3-service" && template !== "capi-service",
);

describe("the http2 feature reaches the generated service", () => {
  it.each(WEB_TEMPLATES)("%s turns on cleartext HTTP/2 on its port", (template) => {
    expect(render(template, ["http2"])).toContain("app.set_h2c_enabled(true);");
  });

  it.each(WEB_TEMPLATES)("%s leaves it off when the feature was not requested", (template) => {
    // The negative control. Without it, a template that emitted the call
    // unconditionally would pass every assertion above — and the feature list
    // would be decoration again, which is the thing this whole file is about.
    expect(render(template, ["websocket"])).not.toContain("set_h2c_enabled");
    expect(render(template, [])).not.toContain("set_h2c_enabled");
  });

  it.each(WEB_TEMPLATES)("%s enables it before start(), where it takes effect", (template) => {
    // `set_h2c_enabled` is read at accept time and is a no-op after `start()`.
    // A call placed after the server is listening is a line that compiles, runs,
    // and changes nothing.
    const source = render(template, ["http2"]);
    const enabled = source.indexOf("set_h2c_enabled(true)");
    const started = source.indexOf("app.start()");
    expect(enabled).toBeGreaterThan(-1);
    expect(started).toBeGreaterThan(-1);
    expect(enabled).toBeLessThan(started);
  });

  it.each(WEB_TEMPLATES)("%s still sets the port exactly once", (template) => {
    // The setup block replaced five hand-written copies of these two lines, so
    // the way it can go wrong is by writing the port twice — which would compile
    // and then serve on whichever call came last.
    const source = render(template, ["http2"]);
    expect(source.match(/app\.set_port\(/gu)).toHaveLength(1);
    expect(source).toContain("app.set_port(8080);");
  });

  it("asks the build for the module the code now uses", () => {
    // The other half of the same claim: the guard is what turns "this libuvcpp
    // has no nghttp2" into one readable compile error instead of a cascade.
    expect(render("hello-http", ["http2"])).toContain("#if !UVCPP_NGHTTP2_ENABLE");
    expect(manifest("hello-http", ["http2"])["features"]).toEqual(["http2"]);
  });
});

describe("the tls feature reaches the generated service", () => {
  /** The generated README, which is where a deployment fact has to be written down. */
  const readme = (template: TemplateId, features: readonly UvpFeature[]): string => {
    const files = renderTemplate(template, { name: "svc", port: 8080, features });
    const file = files.find((entry) => entry.path === "README.md");
    if (file === undefined) throw new Error(`${template} produced no README.md`);
    return file.content;
  };

  it.each(WEB_TEMPLATES)("%s serves TLS instead of cleartext", (template) => {
    const source = render(template, ["tls"]);
    expect(source).toContain("app.enable_ssl(cert, key);");
    expect(source).toContain("app.set_tls_handshake_timeout_ms(10000);");
    expect(source).toContain("#include <cstdlib>");
    expect(manifest(template, ["tls"])["features"]).toEqual(["tls"]);
  });

  it.each(WEB_TEMPLATES)("%s writes no TLS code without the feature", (template) => {
    // The negative control, and the reason it is not decoration: a template that
    // emitted `enable_ssl` unconditionally would link against OpenSSL in every
    // workspace and fail to build wherever libuvcpp was configured without it.
    for (const features of [[], ["websocket"], ["http2"]] as const) {
      expect(render(template, features)).not.toContain("enable_ssl");
      expect(render(template, features)).not.toContain("#include <cstdlib>");
    }
  });

  it.each(WEB_TEMPLATES)("%s refuses to start rather than serve cleartext", (template) => {
    // The failure this whole block exists to prevent, and the only one nobody
    // can see from outside: a caller who asked for HTTPS and got HTTP has
    // traffic that looks protected from their side and is not. So both
    // misconfigurations — half a certificate pair, and a pair libuvcpp cannot
    // read — must return before `start()`, which is what makes them refusals
    // rather than messages printed next to a running plaintext server.
    const source = render(template, ["tls"]);
    const started = source.indexOf("app.start()");
    expect(started).toBeGreaterThan(-1);
    // Read as a block, because `return 1;` appears elsewhere in these templates
    // for reasons that have nothing to do with certificates — counting them in
    // the whole file would be counting the wrong thing and passing by accident
    // on whichever count happened to match.
    const setup = source.slice(
      source.indexOf('std::getenv("UVP_TLS_CERT")'),
      source.indexOf("set_tls_handshake_timeout_ms"),
    );
    expect(setup).not.toBe("");
    expect(setup.match(/return 1;/gu)).toHaveLength(2);
    expect(source.indexOf("set_tls_handshake_timeout_ms")).toBeLessThan(started);
    expect(source.indexOf("app.enable_ssl(cert, key);")).toBeLessThan(started);
  });

  it.each(WEB_TEMPLATES)("%s hands the pair over before it checks it", (template) => {
    // `enable_ssl` is where libuvcpp reads and validates the pair, so a check
    // placed before the call would be reading an empty `ssl_error()` and calling
    // every certificate good.
    const source = render(template, ["tls"]);
    expect(source.indexOf("app.enable_ssl(")).toBeLessThan(source.indexOf("app.ssl_error()"));
  });

  it.each(WEB_TEMPLATES)("%s generates a certificate only when it was given none", (template) => {
    // The self-signed fallback is the *else* branch. Reached in the wrong order
    // it would silently replace a real certificate the operator supplied, and
    // the service would come up on one no client accepts — with the operator
    // holding a certificate file that nothing reads.
    const source = render(template, ["tls"]);
    expect(source.indexOf("if (cert != nullptr)")).toBeLessThan(
      source.indexOf("app.enable_self_signed"),
    );
    expect(source).toContain('app.enable_self_signed("localhost");');
  });

  it.each(WEB_TEMPLATES)("%s says in its README what the certificate will be", (template) => {
    const text = readme(template, ["tls"]);
    expect(text).toContain("## TLS");
    expect(text).toContain("UVP_TLS_CERT=/etc/ssl/private/svc.crt");
    expect(text).toContain("self-signed");
    expect(text).toContain("--tls");
    // A workspace that did not ask for TLS must not describe a certificate it
    // does not serve either.
    expect(readme(template, ["http2"])).not.toContain("## TLS");
  });
});

describe("the http3-service template, which is not a uvcpp_web_app", () => {
  const H3: readonly UvpFeature[] = ["tls", "http3"];

  /** The generated README, which is where a deployment fact has to be written down. */
  const readme = (features: readonly UvpFeature[]): string => {
    const files = renderTemplate("http3-service", { name: "svc", port: 8080, features });
    const file = files.find((entry) => entry.path === "README.md");
    if (file === undefined) throw new Error("http3-service produced no README.md");
    return file.content;
  };

  it("puts one route table on two transports, with no web app anywhere", () => {
    const source = render("http3-service", H3);
    // The shape a reader has to get right: `uvcpp_http_server` runs both legs on
    // one loop and one table, so the routes are registered once and reached over
    // any of them. The handler's third parameter is the `uvcpp_tcp_client*` that
    // is null on the h3 leg.
    expect(source).toContain("uvcpp_http_server server;");
    expect(source.match(/server\.get\("/gu)).toHaveLength(2);
    expect(source).not.toContain("uvcpp_web_app");
  });

  it("installs the QUIC context before it listens, and listens before it runs", () => {
    // The header's own required order, and each edge of it is a line that
    // compiles and does nothing if it is wrong: a QUIC endpoint whose context is
    // missing is refused with `UV_EINVAL` rather than opened, and a port is only
    // connectable after `listen`.
    const source = render("http3-service", H3);
    const context = source.indexOf("set_quic_ssl_context");
    const listenQuic = source.indexOf("server.listen_quic(");
    const listen = source.indexOf("server.listen();");
    const run = source.indexOf("server.run()");
    for (const at of [context, listenQuic, listen, run]) expect(at).toBeGreaterThan(-1);
    expect(context).toBeLessThan(listenQuic);
    expect(listenQuic).toBeLessThan(listen);
    expect(listen).toBeLessThan(run);
  });

  it("gives both legs the same certificate, and says which port each is on", () => {
    const source = render("http3-service", H3);
    expect(source).toContain("server.get_tcp_server()->set_ssl_context(&tls);");
    expect(source).toContain("server.set_quic_ssl_context(&tls);");
    // The UDP port is the one the caller cannot check by connecting, so it is
    // read back and printed rather than assumed to be the number passed in.
    expect(source).toContain("server.quic_listen_port()");
    expect(source).toContain('server.bind("0.0.0.0", 8080)');
    expect(source).toContain("server.listen_quic(8080,");
  });

  it("refuses to start rather than serve something a caller cannot verify", () => {
    // This template has no cleartext mode to fall back to, so every way of being
    // misconfigured ends in a return before the listeners are opened: half a
    // certificate pair, a pair libuvcpp cannot read, and a self-signed
    // certificate that could not be generated. A service that came up anyway
    // would be one no client can verify, which is the failure the whole
    // certificate block exists for.
    const source = render("http3-service", H3);
    const start = source.indexOf("uvcpp_http_server server;");
    expect(start).toBeGreaterThan(-1);
    // Read as a block, because `return 1;` appears elsewhere in this file's
    // generated source for reasons that have nothing to do with certificates.
    const setup = source.slice(source.indexOf('std::getenv("UVP_TLS_CERT")'), start);
    expect(setup.match(/return 1;|return Fail\(/gu)).toHaveLength(3);
    expect(source.indexOf("tls.load_certificate_file")).toBeLessThan(start);
  });

  it("generates a certificate only when it was given none", () => {
    const source = render("http3-service", H3);
    expect(source.indexOf("if (cert != nullptr)")).toBeLessThan(
      source.indexOf("tls.generate_self_signed"),
    );
    // `generate_self_signed` returns a bool here — unlike `uvcpp_web_app`'s
    // `enable_self_signed`, which returns nothing — so a certificate that could
    // not be generated is a case this service can refuse rather than a line it
    // prints and then serves on.
    expect(source).toContain('if (!tls.generate_self_signed("localhost"))');
  });

  it("turns on HTTP/2 for the TCP leg, and never h2c", () => {
    const source = render("http3-service", H3.concat("http2"));
    // Both halves are load-bearing and neither is the default on the plain
    // server, which is the opposite of `uvcpp_web_app`: ALPN is how a TLS client
    // and this server agree on h2, and `set_http2_enabled` is what lets them.
    expect(source).toContain('tls.set_alpn_select_protos({"h2", "http/1.1"});');
    expect(source).toContain("server.set_http2_enabled(true);");

    // h2c is deliberately absent, and this is the assertion that says so. h2c is
    // HTTP/2 over a *cleartext* connection, and this server installs a TLS
    // context on its only TCP listener — so no cleartext connection can reach
    // h2c's 24-byte preface check, and the call would be a line that compiles,
    // runs, and decides nothing.
    expect(source).not.toContain("set_h2c_enabled(true)");

    // The negative control: without the feature, neither line is there at all.
    const cleartext = render("http3-service", H3);
    expect(cleartext).not.toContain("set_http2_enabled");
    expect(cleartext).not.toContain("alpn_select_protos");
    expect(manifest("http3-service", H3)["features"]).toEqual(["tls", "http3"]);
  });

  it("guards every module its headers need, including the web layer", () => {
    // The guard is what turns "this libuvcpp has no QUIC" into one readable
    // compile error. `UVCPP_WEB_ENABLE` is the one a reader would not expect
    // here: the h3 *client* headers install without the web layer, so a check
    // that stopped at HTTP3 and QUIC would pass on a build with no h3 listener.
    const source = render("http3-service", H3);
    for (const symbol of [
      "UVCPP_OPENSSL_ENABLE",
      "UVCPP_HTTP3_ENABLE",
      "UVCPP_QUIC_ENABLE",
      "UVCPP_WEB_ENABLE",
    ]) {
      expect(source, `${symbol} produced no guard`).toContain(`#if !${symbol}`);
    }
  });

  it("says in its README which transport a reader's tools will use", () => {
    const text = readme(H3);
    expect(text).toContain("## HTTP/3");
    expect(text).toContain("HTTP/3 over QUIC");
    // The instruction that would otherwise be wrong: this project has no
    // `set_port`, and the other templates' README says to edit one.
    expect(text).toContain("`server.bind` and `server.listen_quic`");
    expect(text).not.toContain("edit\n`set_port`");
    // The command a reader would copy, with the flag the self-signed default
    // makes necessary. A README that omitted it would hand out a call that is
    // refused before it runs.
    expect(text).toContain("--http-version 3 --no-tls");
  });
});

describe("the db feature reaches the generated service", () => {
  it("replaces the in-memory store with the db module's pool", () => {
    const source = render("rest-api", ["db"]);
    expect(source).toContain("#include <db/uvcpp_db_pool.h>");
    expect(source).toContain("uvcpp_db_pool pool;");
    expect(source).toContain("uvcpp_db_params params;");
    // The connection string is the caller's, and the pool is opened where a
    // failure can be reported at startup rather than on the first request.
    expect(source).toContain("UVP_DATABASE_URL");
    expect(source).toContain("pool.init(url, 1, 4)");
    // The store it replaced, gone rather than left beside the new one.
    expect(source).not.toContain("unordered_map");
    expect(manifest("rest-api", ["db"])["features"]).toEqual(["db"]);
  });

  it("leaves the in-memory store alone when the feature was not requested", () => {
    // The other half, and the one that would catch a branch that always took the
    // database path: a workspace that never asked for a database must not open
    // one, and must not read an environment variable to find out where it is.
    const source = render("rest-api", []);
    expect(source).toContain("std::unordered_map<std::string, std::string> g_items");
    expect(source).not.toContain("uvcpp_db_");
    expect(source).not.toContain("UVP_DATABASE_URL");
    expect(source).not.toContain("getenv");
  });

  it("answers the same routes with either store", () => {
    // The feature changes where the bytes live, not what the service says — so
    // the route table is the same one in both files. A caller who swaps the
    // store keeps their client.
    const memory = render("rest-api", []);
    const database = render("rest-api", ["db"]);
    for (const source of [memory, database]) {
      for (const route of ['"/healthz"', '"/items"', '"/items/:id"']) {
        expect(source, `${route} missing`).toContain(route);
      }
    }
    // The write route is new, because a store that cannot be written to has no
    // durability to test.
    expect(memory).not.toContain("app.post(");
    expect(database).toContain('app.post("/items/:id"');
  });

  it("resumes the chain after every dispatched query, and answers when it cannot dispatch", () => {
    // Three properties of the async shape, each of which fails silently and each
    // of which this template asserts about itself rather than leaving to a lane
    // that takes minutes to run.
    //
    // 1. One `rv->end()` + `next()` pair per dispatch. Ending without resuming
    //    leaves the client waiting for a reply nobody sends, and there is no
    //    error anywhere to say so.
    // 2. The `next` in each callback captured by value — that is what tells the
    //    framework this link resumes later, so the chain waits instead of
    //    finishing the request when the handler returns.
    // 3. The synchronous 503 for a dispatch that never happens: when the pool
    //    returns non-zero it **never calls the callback**, so a handler that did
    //    not answer for that case would leave the request open for good.
    // The dispatched calls are the ones given a loop. The schema statement at
    // startup is deliberately not one of them: it runs before `app.start()`, on
    // a thread that is not the loop's, which is the only place the synchronous
    // pool methods are allowed.
    const source = render("rest-api", ["db"]);
    const dispatches = source.match(/pool\.(?:query|execute)\(app\.loop\(/gu) ?? [];
    expect(dispatches.length).toBeGreaterThan(0);
    expect(source.match(/rp->end\(\);\n\s+next\(\);/gu) ?? []).toHaveLength(dispatches.length);
    expect(source.match(/\[rp, next\]\(/gu) ?? []).toHaveLength(dispatches.length);
    expect(source.match(/if \(dispatched != 0\)/gu) ?? []).toHaveLength(dispatches.length);
    expect(source).toContain('"the database is not accepting work"');
  });

  it("documents the database in the generated README, and only when it is one", () => {
    const readme = (features: readonly UvpFeature[]): string => {
      const files = renderTemplate("rest-api", { name: "svc", port: 8080, features });
      const file = files.find((entry) => entry.path === "README.md");
      if (file === undefined) throw new Error("no README.md");
      return file.content;
    };
    const text = readme(["db"]);
    expect(text).toContain("## Database");
    // The facts a reader cannot get from the source without opening libuvcpp's
    // headers: where the connection string comes from, which dialects exist,
    // which of them needs nothing on the host, and that the placeholders are the
    // dialect's business.
    expect(text).toContain("UVP_DATABASE_URL");
    expect(text).toContain("sqlite://");
    expect(text).toContain("postgres://");
    expect(text).toContain("$1");
    // A database file is where the running service writes, so it is ignored —
    // the same reason the build directory is.
    const gitignore = renderTemplate("rest-api", {
      name: "svc",
      port: 8080,
      features: ["db"],
    }).find((entry) => entry.path === ".gitignore");
    expect(gitignore?.content).toContain("*.db");
    expect(readme([])).not.toContain("## Database");
  });
});

describe("requesting a feature a web-app template has no code for", () => {
  it("records http3 in the manifest and writes no HTTP/3 code for it", () => {
    // Stated rather than left implicit, because the two are different facts and
    // the manifest is what a later `uvp doctor --workspace` reads. `uvcpp_web_app`
    // has no HTTP/3 listener — it documents the switch as arriving "when there is
    // h3" — so on a web-app template the feature buys a build requirement and a
    // compile-time guard, not a protocol. The transport exists in libuvcpp, which
    // is why `http3-service` is written against the plain server instead; this
    // test is about what happens when a caller asks a web-app template for it.
    const source = render("hello-http", ["http3"]);
    expect(manifest("hello-http", ["http3"])["features"]).toEqual(["http3"]);
    expect(source).toContain("#if !UVCPP_HTTP3_ENABLE");
    // Every entry point libuvcpp offers for serving or speaking h3, none of them
    // reachable from a generated service.
    for (const api of ["uvcpp_h3_", "set_http3", "listen_quic", "uvcpp_quic_"]) {
      expect(source).not.toContain(api);
    }
  });

  it("turns every feature into the guard its module actually admits", () => {
    // The vocabulary and the requirement table are two hand-maintained lists that
    // have to agree, and this is where they are checked against each other: a
    // feature whose requirements entry is missing renders no guard at all, which
    // is a request that silently does nothing.
    //
    // These features legitimately render none. libuvcpp has no gRPC switch or
    // config symbol. The SOCKS5/TCP/UDP server headers are also not implied by
    // `UVCPP_NET_ENABLE`: 1.7.0 reports net on without shipping them, so their
    // detection is the header probe and a preprocessor guard would test the
    // wrong fact.
    const withGuard = UVP_FEATURES.filter(
      (feature) =>
        feature !== "grpc" &&
        feature !== "socks5" &&
        feature !== "tcp" &&
        feature !== "udp" &&
        feature !== "http-proxy" &&
        feature !== "orm",
    );
    const withoutGuard = UVP_FEATURES.filter(
      (feature) =>
        feature === "grpc" ||
        feature === "socks5" ||
        feature === "tcp" ||
        feature === "udp" ||
        feature === "http-proxy" ||
        feature === "orm",
    );
    expect(withoutGuard).toEqual(["grpc", "socks5", "tcp", "udp", "http-proxy", "orm"]);

    for (const feature of withGuard) {
      const source = render("hello-http", [feature]);
      expect(source, `${feature} produced no guard`).toContain("#if !UVCPP_");
      expect(manifest("hello-http", [feature])["features"]).toEqual([feature]);
    }

    for (const feature of withoutGuard) {
      expect(render("hello-http", [feature])).not.toContain("#if !UVCPP_");
      expect(manifest("hello-http", [feature])["features"]).toEqual([feature]);
    }
  });
});

describe("the routes `uvp init` reports", () => {
  it("names the one route of the smallest template", () => {
    // The first-run failure this table exists for: `hello-http` answers
    // `GET /hello`, and a natural first request to `GET /` gets a correct 404
    // from a working service.
    expect(templateRoutes("hello-http", [])).toEqual(["GET /hello"]);
  });

  it("reports the db feature's extra route, because the source gains it", () => {
    expect(templateRoutes("rest-api", [])).toEqual([
      "GET /healthz",
      "GET /items",
      "GET /items/:id",
    ]);
    expect(templateRoutes("rest-api", ["db"])).toEqual([
      "GET /healthz",
      "GET /items",
      "GET /items/:id",
      "POST /items/:id",
    ]);
    // The route and the registration move together: one without the other is a
    // caller told to ask a service for something it does not serve.
    expect(render("rest-api", [])).not.toContain('app.post("/items/:id"');
    expect(render("rest-api", ["db"])).toContain('app.post("/items/:id"');
  });

  it("names every registration in the rendered source, in both directions", () => {
    // `serve_static` is one call that registers four routes; the four entries in
    // the table are the four registrations, and this is the call behind them.
    const STATIC_ROUTES: ReadonlySet<string> = new Set([
      "GET /",
      "HEAD /",
      "GET /*path",
      "HEAD /*path",
    ]);
    const registrationOf = (route: string, template: TemplateId): string => {
      if (STATIC_ROUTES.has(route)) return 'app.serve_static("/", "./public")';
      const [method, path] = route.split(" ") as [string, string];
      const call = method === "WS" ? "websocket" : method.toLowerCase();
      // `http3-service` is written against `uvcpp_http_server`, so its routes are
      // registered on `server` rather than on a `uvcpp_web_app`.
      const receiver = template === "http3-service" ? "server" : "app";
      return `${receiver}.${call}("${path}"`;
    };
    // The registrations the source spells out itself. `serve_static` is the one
    // call that registers routes without naming them, so it is counted
    // separately; that is the only place this pair of checks is not mechanical.
    const explicitCalls = (source: string): readonly string[] =>
      [...source.matchAll(/(?:app|server)\.(?:get|post|websocket)\(/gu)].map((match) => match[0]);

    const variants: readonly (readonly [TemplateId, readonly UvpFeature[]])[] = [
      ...TEMPLATE_IDS.filter((template) => template !== "capi-service").map(
        (template): readonly [TemplateId, readonly UvpFeature[]] => [
          template,
          template === "http3-service" ? ["tls", "http3"] : [],
        ],
      ),
      ["rest-api", ["db"]],
    ];

    for (const [template, features] of variants) {
      const source = render(template, features);
      const routes = templateRoutes(template, features);
      const registrations = new Set(routes.map((route) => registrationOf(route, template)));
      for (const registration of registrations) {
        expect(source, `${template} does not register ${registration}`).toContain(registration);
      }

      // The reverse direction: a registration in the source that the table omits
      // would tell the caller about fewer routes than the service answers. A
      // count catches that even when the extra route has no table entry to
      // search for.
      const tableCalls = routes.filter((route) => !STATIC_ROUTES.has(route)).length;
      expect(
        explicitCalls(source).length,
        `${template} registers a route the table does not name`,
      ).toBe(tableCalls);
      if (template === "static-files") {
        expect(source.match(/app\.serve_static\(/gu)?.length ?? 0).toBe(1);
      }
    }
  });
});

describe("the websocket-test template", () => {
  it("carries the bounded echo log, the echo route, and the console", () => {
    const source = render("websocket-test", ["websocket"]);

    // The two things this template exists for beyond websocket-echo: a bounded
    // record of what arrived, and a page that can drive it without another tool.
    expect(source).toContain("uvcpp_set_threadpool_size(0)");
    expect(source).toContain("constexpr size_t kMaxLogEntries");
    expect(source).toContain("g_dropped");
    expect(source).toContain('app.get("/api/echo-log"');
    expect(source).toContain('app.websocket("/ws"');
    expect(source).toContain('app.serve_static("/", "./public")');

    // The log is JSON, and a peer may put any byte in a text frame. The
    // three short escapes cover newline, carriage return, and tab; every
    // other control character needs the universal form or the response
    // stops parsing.
    expect(source).toContain("static_cast<unsigned char>(c) < 32");

    const files = renderTemplate("websocket-test", {
      name: "svc",
      port: 8080,
      features: ["websocket"],
    });
    const consoleFile = files.find((file) => file.path === "public/index.html");
    expect(consoleFile, "websocket-test produced no public/index.html").toBeDefined();
    expect(consoleFile?.content).toContain("WebSocket test");
    expect(consoleFile?.content).toContain("/api/echo-log");

    // The console is served from the same origin as the route, and `tls`
    // turns that origin HTTPS. A page that hardcodes the cleartext scheme
    // would have its upgrade blocked before it left the browser.
    expect(consoleFile?.content).toContain("location.protocol");
    expect(consoleFile?.content).toContain("wss://");

    expect(templateRoutes("websocket-test", [])).toEqual([
      "GET /healthz",
      "GET /api/echo-log",
      "WS /ws",
      "GET /",
      "HEAD /",
      "GET /*path",
      "HEAD /*path",
    ]);
  });
});

/**
 * Render a composition for the module tests.
 *
 * At module scope rather than inside the `describe`: the callback's own line
 * budget is an error at 150, and the helpers are not part of what these tests
 * assert.
 */
const compose = (
  template: TemplateId,
  modules: readonly UvpModule[] | undefined,
  features: readonly UvpFeature[] = ["websocket"],
  eventPayloads?: UvpEventPayloadPolicy,
) =>
  renderTemplate(template, {
    name: "svc",
    port: 8080,
    features,
    ...(modules === undefined ? {} : { modules }),
    ...(eventPayloads === undefined ? {} : { eventPayloads }),
  });

const mainOf = (files: readonly { path: string; content: string }[]): string => {
  const main = files.find((file) => file.path === "src/main.cpp");
  if (main === undefined) throw new Error("no src/main.cpp");
  return main.content;
};

const manifestOf = (
  files: readonly { path: string; content: string }[],
): Record<string, unknown> => {
  const file = files.find((entry) => entry.path === "uvp.json");
  if (file === undefined) throw new Error("no uvp.json");
  return JSON.parse(file.content) as Record<string, unknown>;
};

describe("application module composition", () => {
  it("composes exactly the selected behaviours, not the template's default", () => {
    const source = mainOf(compose("websocket-test", ["health", "echo-log"]));

    expect(source).toContain('app.get("/healthz"');
    expect(source).toContain('app.get("/api/echo-log"');
    expect(source).toContain("constexpr size_t kMaxLogEntries");
    expect(source).not.toContain('app.websocket("/ws"');
    expect(source).not.toContain("app.serve_static(");
    expect(source).not.toContain("#include <web/uvcpp_ws_connection.h>");
  });

  it("makes the same file however the module list is ordered", () => {
    expect(mainOf(compose("websocket-test", ["echo-log", "health"]))).toBe(
      mainOf(compose("websocket-test", ["health", "echo-log"])),
    );
  });

  it("keeps the no-modules output identical to naming the default set", () => {
    // Omitting `modules` means the template's default; naming the same set
    // explicitly must land on the same bytes, or the default is a second code
    // path that can drift.
    expect(mainOf(compose("websocket-test", undefined))).toBe(
      mainOf(compose("websocket-test", ["static-console", "websocket-echo", "echo-log", "health"])),
    );
  });

  it("composes no routes when the selection is explicitly empty", () => {
    const source = mainOf(compose("websocket-test", []));
    expect(source).toContain("registers no routes");
    expect(source).not.toContain("app.get(");
    expect(source).not.toContain("app.websocket(");
    expect(compose("websocket-test", []).some((file) => file.path === "public/index.html")).toBe(
      false,
    );
  });

  it("records the selection in the manifest only when it is not the default", () => {
    expect(manifestOf(compose("websocket-test", undefined))["modules"]).toBeUndefined();
    expect(manifestOf(compose("websocket-test", ["health", "echo-log"]))["modules"]).toEqual([
      "health",
      "echo-log",
    ]);
    // Every other template's default is no modules, so no field is written.
    expect(manifestOf(compose("hello-http", undefined, []))["modules"]).toBeUndefined();
  });

  it("adds a module's routes to a template that has its own", () => {
    const source = mainOf(compose("hello-http", ["echo-log"], []));
    expect(source).toContain('app.get("/hello"');
    expect(source).toContain('app.get("/api/echo-log"');
    expect(templateRoutes("hello-http", [], ["echo-log"])).toEqual([
      "GET /hello",
      "GET /api/echo-log",
    ]);
  });

  it("ships the console asset only when the console module is selected", () => {
    const withoutConsole = compose("websocket-test", ["websocket-echo", "echo-log"]);
    expect(withoutConsole.some((file) => file.path === "public/index.html")).toBe(false);

    const withConsole = compose("websocket-test", ["websocket-echo", "echo-log", "static-console"]);
    const console = withConsole.find((file) => file.path === "public/index.html");
    expect(console).toBeDefined();
    expect(console?.content).toContain("/api/echo-log");
    expect(console?.content).toContain("scheme + location.host + '/ws'");
  });

  it("composes the evidence log as a middleware plus a read-only endpoint", () => {
    const source = mainOf(compose("hello-http", ["evidence-log"], []));

    expect(source).toContain("kMaxEvidenceEvents");
    expect(source).toContain("app.use([](uvcpp_web_request& req, uvcpp_web_response& resp");
    expect(source).toContain("resp.on_sent(");
    expect(source).toContain('app.get("/api/events"');
    expect(source).toContain('kEvidencePayloadPolicy = "summary"');
    // No WebSocket module is selected, so there is no message hook to emit, and
    // the two summary helpers that only a message event calls would be unused
    // functions — a warning the generated C++ must not provoke.
    expect(source).not.toContain("EvidenceTextSummary");
    expect(source).not.toContain("EvidenceHexSummary");
    expect(source).not.toContain('RecordEvidence({EvidenceNowMs(), "message"');
  });

  it("records WebSocket messages as events without copying the text payload", () => {
    const source = mainOf(compose("websocket-test", ["websocket-echo", "evidence-log"]));

    expect(source).toContain('RecordEvidence({EvidenceNowMs(), "message"');
    expect(source).toContain("EvidenceTextSummary(message)");
    expect(source).toContain("EvidenceHexSummary(data, len)");
    // The default policy is what keeps the raw text out of the log: the only
    // occurrence of the message body is the echo itself.
    expect(source).not.toContain('"text", message');
  });

  it("omits the evidence log entirely when it is not selected", () => {
    const source = mainOf(compose("hello-http", ["health"], []));
    expect(source).not.toContain("RecordEvidence");
    expect(source).not.toContain("app.use(");
    expect(source).not.toContain("/api/events");
    expect("evidence" in manifestOf(compose("hello-http", ["health"], []))).toBe(false);
  });

  it("records the default summary policy in the source, the manifest, and the endpoint", () => {
    const files = compose("hello-http", ["evidence-log", "websocket-echo"], ["websocket"]);
    const source = mainOf(files);
    expect(source).toContain('kEvidencePayloadPolicy = "summary"');
    expect(source).toContain("EvidenceTextSummary(message)");
    expect(source).toContain('"payload":"length and FNV-1a hash for text');
    expect(manifestOf(files)["evidence"]).toEqual({ payloads: "summary" });
  });

  it("keeps the text itself only when verbatim retention is asked for", () => {
    const files = compose(
      "hello-http",
      ["evidence-log", "websocket-echo"],
      ["websocket"],
      "verbatim",
    );
    const source = mainOf(files);
    expect(source).toContain('kEvidencePayloadPolicy = "verbatim"');
    // The summary helper exists only under `summary`; emitting it here would be
    // an unused function in a workspace that chose to retain the text.
    expect(source).not.toContain("EvidenceTextSummary");
    expect(source).toContain("message, message.size(), true");
    expect(source).toContain('"payload":"the text a peer sent, JSON-escaped');
    expect(manifestOf(files)["evidence"]).toEqual({ payloads: "verbatim" });
  });

  it("registers every route a composition reports, and no others", () => {
    // The same two-way check the template table gets, for selections the table
    // has no static entry for: what `uvp init` reports is what the source does.
    const staticRoutes: ReadonlySet<string> = new Set([
      "GET /",
      "HEAD /",
      "GET /*path",
      "HEAD /*path",
    ]);
    for (const modules of [
      ["health"],
      ["echo-log"],
      ["evidence-log"],
      ["websocket-echo"],
      ["health", "echo-log", "websocket-echo", "static-console"],
    ] as const) {
      const source = mainOf(compose("websocket-test", modules));
      const routes = templateRoutes("websocket-test", [], modules);
      for (const route of routes) {
        if (staticRoutes.has(route)) {
          expect(source).toContain('app.serve_static("/", "./public")');
          continue;
        }
        const [method, path] = route.split(" ") as [string, string];
        const call = method === "WS" ? "websocket" : method.toLowerCase();
        expect(source, `${modules.join(",")} does not register ${route}`).toContain(
          `app.${call}("${path}"`,
        );
      }
      const explicit = source.match(/app\.(?:get|websocket)\(/gu) ?? [];
      const tableCalls = routes.filter((route) => !staticRoutes.has(route)).length;
      expect(explicit.length, `${modules.join(",")} registers an unreported route`).toBe(
        tableCalls,
      );
    }
  });
});

/**
 * Render a template with a skin selection.
 *
 * `modules` stays undefined here unless a test needs to pin it, so the
 * template's own default (which is what `uvp init` applies) is under test.
 */
const withFrontends = (
  template: TemplateId,
  frontends: readonly UvpFrontendSelection[],
  options: { modules?: readonly UvpModule[]; features?: readonly UvpFeature[] } = {},
): readonly { path: string; content: string }[] =>
  renderTemplate(template, {
    name: "svc",
    port: 8080,
    features: options.features ?? [],
    frontends,
    ...(options.modules === undefined ? {} : { modules: options.modules }),
  });

const pathOf = (files: readonly { path: string }[], path: string): boolean =>
  files.some((file) => file.path === path);

describe("static frontend composition", () => {
  it("writes no page for a backend template that selects none", () => {
    // The acceptance criterion behind this: `--frontend none` (and omitting the
    // flag) must not leave a `public/` directory behind. A backend template
    // serves no files, and adding an empty document root would say otherwise.
    const files = withFrontends("hello-http", []);
    expect(files.every((file) => !file.path.startsWith("public/"))).toBe(true);
    expect(mainOf(files)).not.toContain("app.serve_static(");
  });

  it("writes one skin under public/<skin>/ and serves the document root", () => {
    const files = withFrontends("hello-http", ["h5-tech"]);
    for (const asset of ["index.html", "app.css", "app.js"]) {
      expect(pathOf(files, `public/h5-tech/${asset}`), asset).toBe(true);
    }
    const source = mainOf(files);
    expect(source).toContain('app.serve_static("/", "./public")');
    // serve_static answers every request it sees; registered before the exact
    // route it would shadow it.
    expect(source.indexOf('app.get("/hello"')).toBeLessThan(
      source.indexOf('app.serve_static("/", "./public")'),
    );
    // The selector is the page at `/`, because this template has none.
    expect(files.find((file) => file.path === "public/index.html")?.content).toContain(
      'href="./h5-tech/"',
    );
  });

  it("reports the routes the selected skins make the service answer", () => {
    expect(templateRoutes("hello-http", [], [], [])).toEqual(["GET /hello"]);
    expect(templateRoutes("hello-http", [], [], ["h5-tech"])).toEqual([
      "GET /hello",
      "GET /",
      "HEAD /",
      "GET /*path",
      "HEAD /*path",
    ]);
  });

  it("records the selection in the manifest in canonical order", () => {
    const files = withFrontends("hello-http", ["h5-tech", "h5-minimal"]);
    expect(manifestOf(files)["frontends"]).toEqual(["h5-minimal", "h5-tech"]);
    // Two requests that name the same skins in another order generate the same
    // workspace; the manifest is part of that file set.
    expect(manifestOf(withFrontends("hello-http", ["h5-minimal", "h5-tech"]))).toEqual(
      manifestOf(files),
    );
    expect(manifestOf(withFrontends("hello-http", []))["frontends"]).toBeUndefined();
  });

  it("writes every skin when several are asked for", () => {
    const files = withFrontends("rest-api", ["h5-minimal", "h5-dashboard", "h5-tech"]);
    for (const frontend of UVP_FRONTENDS) {
      expect(pathOf(files, `public/${frontend}/index.html`), frontend).toBe(true);
    }
    const selector = files.find((file) => file.path === "public/index.html")?.content ?? "";
    for (const frontend of UVP_FRONTENDS) {
      expect(selector).toContain(`href="./${frontend}/"`);
    }
  });

  it("keeps the websocket-test console at / and links the skins from it", () => {
    // The console is the page that drives the routes this template serves, so a
    // selector may not replace it. The skins are still reachable, and the
    // console says where.
    const files = withFrontends("websocket-test", ["h5-tech"], { features: ["websocket"] });
    const index = files.find((file) => file.path === "public/index.html")?.content ?? "";
    expect(index).toContain("WebSocket test");
    expect(index).toContain('href="./h5-tech/"');
    expect(index).not.toContain('Static skins:</strong> <a href="./h5-tech/">h5-tech</a>\n</html>');

    const source = mainOf(files);
    // The static-console module already registers the root; a second call would
    // be two registrations over one tree and a route table that disagrees.
    expect(source.match(/app\.serve_static\(/gu)?.length ?? 0).toBe(1);
    // The module's four routes are named once, not twice.
    const routes = templateRoutes("websocket-test", ["websocket"], undefined, ["h5-tech"]);
    expect(routes.filter((route) => route === "GET /")).toHaveLength(1);
  });

  it("serves skins from websocket-test when the console module is not selected", () => {
    const files = withFrontends("websocket-test", ["h5-minimal"], {
      features: ["websocket"],
      modules: ["health"],
    });
    expect(mainOf(files)).toContain('app.serve_static("/", "./public")');
    expect(files.find((file) => file.path === "public/index.html")?.content).toContain(
      'href="./h5-minimal/"',
    );
  });

  it("replaces the static-files placeholder with the selector", () => {
    // The placeholder is one heading and has no function the selector lacks;
    // leaving it at `/` would hide the skins behind an unlisted path.
    const files = withFrontends("static-files", ["h5-dashboard"]);
    const index = files.find((file) => file.path === "public/index.html")?.content ?? "";
    expect(index).toContain('href="./h5-dashboard/"');
    expect(index).not.toBe(`<!doctype html>\n<title>svc</title>\n<h1>svc</h1>\n`);
    expect(mainOf(files).match(/app\.serve_static\(/gu)).toHaveLength(1);
  });

  it("adds no document root to http3-service, because it registers none", () => {
    // The service refuses this combination before rendering. The pure route
    // table is tested here so it cannot claim a route the template does not
    // register if that refusal is ever moved.
    expect(templateRoutes("http3-service", ["tls", "http3"], [], ["h5-tech"])).toEqual([
      "GET /hello",
      "GET /healthz",
    ]);
  });

  it("documents where each skin is served and that it loads nothing remote", () => {
    const readmeFile = withFrontends("hello-http", ["h5-tech"]).find(
      (file) => file.path === "README.md",
    )?.content;
    expect(readmeFile).toContain("## Frontend");
    expect(readmeFile).toContain("- `/h5-tech/`");
    expect(readmeFile).toContain("network unavailable");
    expect(
      withFrontends("hello-http", []).find((file) => file.path === "README.md")?.content,
    ).not.toContain("## Frontend");
  });
});

describe("frontend app composition", () => {
  it("writes a standalone frontend project and no public/ document root", () => {
    const files = withFrontends("hello-http", ["vue3"]);
    for (const path of [
      "frontend/package.json",
      "frontend/package-lock.json",
      "frontend/vite.config.js",
      "frontend/index.html",
      "frontend/src/main.js",
      "frontend/src/App.vue",
      "frontend/src/style.css",
      "frontend/README.md",
    ]) {
      expect(pathOf(files, path), path).toBe(true);
    }
    expect(files.some((file) => file.path.startsWith("public/"))).toBe(false);
    // Node is not part of the C++ build: the CMake file must not mention it.
    const cmake = files.find((file) => file.path === "CMakeLists.txt")?.content ?? "";
    expect(cmake).not.toContain("npm");
    expect(cmake).not.toContain("frontend");
  });

  it("serves frontend/dist only when the build output exists", () => {
    const source = mainOf(withFrontends("hello-http", ["vue3"]));
    expect(source).toContain("#include <fstream>");
    expect(source).not.toContain("#include <filesystem>");
    expect(source).toContain('std::ifstream frontend_entry("./frontend/dist/index.html");');
    expect(source).toContain("if (frontend_entry.good()) {");
    expect(source).toContain('app.serve_static("/", "./frontend/dist", frontend_options);');
    expect(source).toContain("frontend_options.spa_fallback = true;");
    // A missing document root is a 500 for every request in libuvcpp's static
    // server, so the unbuilt path must answer with the instruction instead.
    expect(source).toContain("resp.status(503)");
    expect(source).toContain("npm ci && npm run build");
    // serve_static is the fallback; the template's own route still wins.
    expect(source.indexOf('app.get("/hello"')).toBeLessThan(
      source.indexOf("if (frontend_entry.good())"),
    );
  });

  it("reports the document-root routes a built app serves", () => {
    expect(templateRoutes("hello-http", [], [], ["vue3"])).toEqual([
      "GET /hello",
      "GET /",
      "HEAD /",
      "GET /*path",
      "HEAD /*path",
    ]);
    // The templates that own the root keep their own route list.
    expect(templateRoutes("static-files", [], undefined, ["react"])).toEqual([
      "GET /healthz",
      "GET /",
      "HEAD /",
      "GET /*path",
      "HEAD /*path",
    ]);
  });

  it("records the app in the manifest and documents the build", () => {
    const files = withFrontends("hello-http", ["svelte"]);
    expect(manifestOf(files)["frontends"]).toEqual(["svelte"]);
    const readme = files.find((file) => file.path === "README.md")?.content ?? "";
    expect(readme).toContain("## Frontend");
    expect(readme).toContain("npm ci");
    expect(readme).toContain("frontend/dist");
    expect(readme).toContain("503");
    expect(readme).toContain("^22.19.0 || ^24.11.0 || >=26.0.0");
  });

  it("writes each framework with its own entry, component, and pinned manifest", () => {
    const cases = [
      { app: "vue3", entry: "frontend/src/main.js", component: "frontend/src/App.vue" },
      { app: "react", entry: "frontend/src/main.jsx", component: "frontend/src/App.jsx" },
      { app: "svelte", entry: "frontend/src/main.js", component: "frontend/src/App.svelte" },
    ] as const;
    for (const { app, entry, component } of cases) {
      const files = withFrontends("rest-api", [app]);
      expect(pathOf(files, entry), `${app} ${entry}`).toBe(true);
      const componentFile = files.find((file) => file.path === component);
      expect(componentFile?.content, `${app} ${component}`).toContain("svc");
      const manifestText =
        files.find((file) => file.path === "frontend/package.json")?.content ?? "";
      const manifestJson = JSON.parse(manifestText) as {
        devDependencies: Record<string, string>;
      };
      const versions = Object.values({
        ...(manifestJson.devDependencies as Record<string, string>),
      });
      expect(versions.length, app).toBeGreaterThan(0);
      for (const version of versions) expect(version, app).toMatch(/^\d+\.\d+\.\d+$/u);
    }
  });

  it("composes an app on a WebSocket template without disturbing its routes", () => {
    const files = withFrontends("websocket-echo", ["react"], { features: ["websocket"] });
    expect(mainOf(files)).toContain('app.websocket("/echo"');
    expect(mainOf(files)).toContain("if (frontend_entry.good()) {");
    expect(manifestOf(files)["frontends"]).toEqual(["react"]);
  });

  it("renders the same files for the same app regardless of how it was named", () => {
    expect(withFrontends("hello-http", ["vue3"])).toEqual(withFrontends("hello-http", ["vue3"]));
  });
});

/**
 * The split layout is opt-in and must not change the default tree.
 *
 * These tests inspect the generated strings because the renderer is the
 * producer; the toolchain lane later builds the same tree against a real
 * libuvcpp. Both are needed: a string assertion can say the include and the
 * install call agree, a build can say the C++ is real.
 */
const splitFiles = (
  template: TemplateId,
  modules: readonly UvpModule[],
  features: readonly UvpFeature[] = ["websocket"],
  moduleFiles?: readonly { module: string; source: string }[],
) =>
  renderTemplate(template, {
    name: "svc",
    port: 8080,
    features,
    modules,
    layout: "split",
    ...(moduleFiles === undefined ? {} : { moduleFiles }),
  });

const fileAt = (files: readonly { path: string; content: string }[], path: string): string => {
  const file = files.find((entry) => entry.path === path);
  if (file === undefined) throw new Error(`missing generated file ${path}`);
  return file.content;
};

describe("split module layout", () => {
  it("writes one header and one source per selected module", () => {
    const files = splitFiles("websocket-test", [
      "health",
      "echo-log",
      "websocket-echo",
      "static-console",
    ]);
    for (const path of [
      "src/modules/health.h",
      "src/modules/health.cpp",
      "src/modules/echo_log.h",
      "src/modules/echo_log.cpp",
      "src/modules/websocket_echo.h",
      "src/modules/websocket_echo.cpp",
      "src/modules/static_console.h",
      "src/modules/static_console.cpp",
    ]) {
      expect(
        files.some((file) => file.path === path),
        path,
      ).toBe(true);
    }
    expect(files.some((file) => file.path === "src/modules/evidence_log.cpp")).toBe(false);
  });

  it("wires main, CMake and uvp.json to the written files", () => {
    const files = splitFiles("websocket-test", [
      "health",
      "echo-log",
      "websocket-echo",
      "static-console",
    ]);
    const main = fileAt(files, "src/main.cpp");
    expect(main).toContain('#include "modules/health.h"');
    expect(main).toContain('#include "modules/echo_log.h"');
    expect(main).toContain("uvp_install_health(app);");
    expect(main).toContain("uvp_install_echo_log(app);");
    expect(main).toContain("uvp_install_websocket_echo(app);");
    expect(main).toContain("uvp_install_static_console(app);");
    expect(main).not.toContain('app.get("/healthz"');
    expect(main).not.toContain('app.get("/api/echo-log"');

    const cmake = fileAt(files, "CMakeLists.txt");
    for (const path of [
      "src/main.cpp",
      "src/modules/health.cpp",
      "src/modules/echo_log.cpp",
      "src/modules/websocket_echo.cpp",
      "src/modules/static_console.cpp",
    ]) {
      expect(cmake, path).toContain(path);
    }
    expect(cmake).toContain("target_include_directories(svc PRIVATE");

    const manifest = JSON.parse(fileAt(files, "uvp.json")) as Record<string, unknown>;
    expect(manifest["module_layout"]).toBe("split");
    expect(manifest["module_files"]).toEqual({
      health: { source: "src/modules/health.cpp", header: "src/modules/health.h" },
      "echo-log": { source: "src/modules/echo_log.cpp", header: "src/modules/echo_log.h" },
      "websocket-echo": {
        source: "src/modules/websocket_echo.cpp",
        header: "src/modules/websocket_echo.h",
      },
      "static-console": {
        source: "src/modules/static_console.cpp",
        header: "src/modules/static_console.h",
      },
    });
  });

  it("honours a custom source path and includes the derived header", () => {
    const files = splitFiles(
      "hello-http",
      ["health"],
      [],
      [{ module: "health", source: "src/http/health_api.cpp" }],
    );
    const main = fileAt(files, "src/main.cpp");
    expect(main).toContain('#include "http/health_api.h"');
    expect(files.some((file) => file.path === "src/http/health_api.cpp")).toBe(true);
    expect(files.some((file) => file.path === "src/http/health_api.h")).toBe(true);
    expect(fileAt(files, "CMakeLists.txt")).toContain("src/http/health_api.cpp");
  });

  it("calls the echo log through its header in a split websocket-echo template", () => {
    // The template's own /echo handler used the single-file PushLog/NowMs helpers
    // in both layouts; in split layout those names are private to echo_log.cpp,
    // so main.cpp compiled with two undeclared identifiers.
    const files = splitFiles("websocket-echo", ["echo-log"], ["websocket"]);
    const main = fileAt(files, "src/main.cpp");
    expect(main).toContain("uvp_echo_log_push_text(message);");
    expect(main).not.toContain("PushLog({NowMs()");
    expect(main).toContain('#include "modules/echo_log.h"');
  });

  it("keeps the evidence middleware and route in the evidence module", () => {
    const files = splitFiles("websocket-test", ["evidence-log", "websocket-echo"]);
    const main = fileAt(files, "src/main.cpp");
    const evidence = fileAt(files, "src/modules/evidence_log.cpp");
    const websocket = fileAt(files, "src/modules/websocket_echo.cpp");
    expect(main).toContain("uvp_install_evidence_log(app);");
    expect(main).not.toContain("app.use([](uvcpp_web_request& req");
    expect(evidence).toContain("app.use([](uvcpp_web_request& req");
    expect(evidence).toContain('app.get("/api/events"');
    expect(evidence).toContain("uvp_evidence_record_text");
    expect(websocket).toContain("uvp_evidence_record_text(message);");
    expect(websocket).toContain("uvp_evidence_record_binary(data, len);");
  });

  it("leaves the default single layout byte-identical and records no split fields", () => {
    const omitted = renderTemplate("websocket-test", {
      name: "svc",
      port: 8080,
      features: ["websocket"],
      modules: ["health", "echo-log"],
    });
    const explicit = renderTemplate("websocket-test", {
      name: "svc",
      port: 8080,
      features: ["websocket"],
      modules: ["health", "echo-log"],
      layout: "single",
    });
    expect(explicit).toEqual(omitted);
    expect(omitted.some((file) => file.path.startsWith("src/modules/"))).toBe(false);
    const manifest = JSON.parse(fileAt(omitted, "uvp.json")) as Record<string, unknown>;
    expect(manifest["module_layout"]).toBeUndefined();
    expect(manifest["module_files"]).toBeUndefined();
  });
});

describe("composable module rendering", () => {
  it("renders the TCP and UDP echo modules' includes and start calls", () => {
    const source =
      renderTemplate("hello-http", {
        name: "svc",
        port: 8080,
        features: ["tcp", "udp"],
        modules: ["tcp-echo", "udp-echo"],
      }).find((file) => file.path === "src/main.cpp")?.content ?? "";
    expect(source).toContain("#include <net/uvcpp_tcp_server.h>");
    expect(source).toContain("#include <net/uvcpp_udp_server.h>");
    expect(source).toContain("uvp_start_tcp_echo();");
    expect(source).toContain("uvp_start_udp_echo();");
  });

  it("renders the C ABI template as C++ calling uvcpp_c_* entry points", () => {
    const files = renderTemplate("capi-service", {
      name: "svc",
      port: 8080,
      features: ["capi"],
    });
    const source = files.find((file) => file.path === "src/main.cpp")?.content ?? "";
    expect(source).toContain("#include <capi/uvcpp_c.h>");
    expect(source).toContain("uvcpp_c_abi_version() != UVCPP_C_ABI_VERSION");
    expect(source).toContain("uvcpp_c_app_new()");
    expect(source).toContain('uvcpp_c_app_get(app, "/hello"');
    expect(source).not.toContain("app.start()");
    expect(templateRoutes("capi-service", ["capi"])).toEqual(["GET /hello"]);
  });

  it("renders compression setup when zlib or brotli is selected", () => {
    const source =
      renderTemplate("hello-http", {
        name: "svc",
        port: 8080,
        features: ["zlib"],
      }).find((file) => file.path === "src/main.cpp")?.content ?? "";
    expect(source).toContain("app.set_compression(true);");
    expect(source).toContain("app.set_compress_min_body_size(0);");
  });

  it("renders the HTTP proxy module's include and start call", () => {
    const source =
      renderTemplate("hello-http", {
        name: "svc",
        port: 8080,
        features: ["http-proxy"],
        modules: ["http-proxy"],
      }).find((file) => file.path === "src/main.cpp")?.content ?? "";
    expect(source).toContain("#include <net/uvcpp_http_proxy_server.h>");
    expect(source).toContain("uvp_start_http_proxy();");
    expect(source).toContain("UVP_HTTP_PROXY_PORT");
  });

  it("renders the ORM CRUD module's model and routes", () => {
    const source =
      renderTemplate("hello-http", {
        name: "svc",
        port: 8080,
        features: ["db", "orm"],
        modules: ["orm-crud"],
      }).find((file) => file.path === "src/main.cpp")?.content ?? "";
    expect(source).toContain("UVCPP_ORM_MODEL(uvp_orm_item");
    expect(source).toContain('app.post("/orm/items"');
    expect(source).toContain('app.get("/orm/items/:id"');
  });

  it("renders the SOCKS5 proxy module's include and start call", () => {
    const source =
      renderTemplate("hello-http", {
        name: "svc",
        port: 8080,
        features: ["socks5"],
        modules: ["socks5-proxy"],
      }).find((file) => file.path === "src/main.cpp")?.content ?? "";
    expect(source).toContain("#include <net/uvcpp_socks5_server.h>");
    expect(source).toContain("uvp_start_socks5_proxy();");
    expect(source).toContain("UVP_SOCKS5_PORT");
    expect(source).toContain("127.0.0.1");
  });

  it("renders the WebSocket probe module's include and route", () => {
    const source =
      renderTemplate("hello-http", {
        name: "svc",
        port: 8080,
        features: ["ws-client"],
        modules: ["ws-probe"],
      }).find((file) => file.path === "src/main.cpp")?.content ?? "";
    expect(source).toContain("#include <webapp/uvcpp_web_ws_client.h>");
    expect(source).toContain('app.get("/ws-probe"');
    expect(source).toContain("uvcpp_web_ws_client client;");
    expect(source).toContain("UVP_WS_URL");
  });

  it("renders the outbound HTTP client module's include, parser, and route", () => {
    const source =
      renderTemplate("hello-http", {
        name: "svc",
        port: 8080,
        features: ["http-client"],
        modules: ["http-fetch"],
      }).find((file) => file.path === "src/main.cpp")?.content ?? "";
    expect(source).toContain("#include <web/uvcpp_http_client.h>");
    expect(source).toContain('app.get("/fetch"');
    expect(source).toContain("uvcpp_http_client client;");
    expect(source).toContain("UVP_FETCH_URL");
  });

  it("renders the Redis cache module's include and routes", () => {
    const source =
      renderTemplate("hello-http", {
        name: "svc",
        port: 8080,
        features: ["redis"],
        modules: ["redis-cache"],
      }).find((file) => file.path === "src/main.cpp")?.content ?? "";
    expect(source).toContain("#include <redis/uvcpp_redis.h>");
    expect(source).toContain('app.get("/cache/:key"');
    expect(source).toContain('app.post("/cache/:key"');
    expect(source).toContain("EnsureRedisCache(app);");
  });
});
