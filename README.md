<div align="center">

<p>
  <img src="docs/assets/uvp/uvp-color.svg" alt="uvp" width="132">
</p>

**English** · [简体中文](docs/readme/README_zh.md) · [Website](https://antruly.github.io/uvp/)

# uvp: libuv-powered, AI-native web framework

### One MCP for building, running, and verifying libuvcpp-powered C++ web services.

**Describe a service. Get C++ that builds, runs, and answers — with the evidence to prove it.**

[![MCP tool catalog](https://img.shields.io/badge/MCP-tool_catalog-5c4ee5?style=flat-square)](docs/mcp-contracts.md#generated-catalog)
[![Official website](https://img.shields.io/badge/website-live-4ce3d0?style=flat-square)](https://antruly.github.io/uvp/)
[![libuvcpp baseline](https://img.shields.io/badge/libuvcpp-1.7.0-2c3e50?style=flat-square)](https://github.com/Antruly/libuvcpp)
[![Node.js requirements](https://img.shields.io/badge/Node.js-requirements-339933?style=flat-square&logo=nodedotjs&logoColor=white)](#requirements)
[![MIT license](https://img.shields.io/badge/license-MIT-f4c430?style=flat-square)](LICENSE)

[Quick start](#quick-start) · [How uvp works](#how-uvp-works) · [What uvp can do](#what-uvp-can-do) · [Template registry](#template-registry) · [Current status](#current-status) · [FAQ](#faq) · [Documentation](#documentation)

<code>npx uvp-agents setup</code>

</div>

> [!IMPORTANT]
> uvp is distributed from [Antruly/uvp](https://github.com/Antruly/uvp) and
> published on npm as `uvp-agents`. A similar repository name or a copied README
> does not establish that a download is official.

**Website:** [antruly.github.io/uvp](https://antruly.github.io/uvp/) — the workflow, templates, and the evidence model in one page.

---

uvp turns a description of a C++ web service into a real CMake project, builds it
against [libuvcpp](https://github.com/Antruly/libuvcpp), starts it, drives
requests at it, and hands back a report that separates what it **observed** from
what it **derived** and from what it could **not establish**.

It is one CLI and one MCP server. The same 23 tool contracts back both, so
an agent and a shell script get identical behaviour and identical evidence.

The generated code is not a uvp artifact. It is ordinary libuvcpp C++ that builds
with `cmake -S . -B build && cmake --build build` and nothing else installed. You
can walk away from uvp and keep the project.

## Quick start

### Requirements

- Node.js `^22.19.0 || ^24.11.0 || >=26.0.0`
- A C++14 compiler (`g++` or `clang++`; MSVC 2019+ or MinGW-w64 on Windows).
  This is the one host prerequisite `uvp env` does not download.
- Everything else is installed by uvp:

  ```bash
  npm install -g uvp-agents
  uvp env
  ```

  `uvp env` proposes the newest supported [libuvcpp](https://github.com/Antruly/libuvcpp)
  (1.11.0) and CMake (3.31.6) for this host and selects them. Every question has
  a default, so pressing Enter through the prompts is a complete install. On
  Windows the default libuvcpp archive is MinGW; pass `--variant msvc-x64` to use
  the MSVC one. See [Install the C++ toolchain](docs/environment.md).

- `pkg-config` (or `pkgconf`) is still needed for the release archive's
  `lib/pkgconfig/uvcpp.pc` route. A `cmake --install`ed libuvcpp answers
  `find_package(uvcpp CONFIG)` instead and does not need it.

On Windows the archive route uses the same `pkg-config` lookup CMake does:
`pkg-config.bat` is one of the names CMake searches, and from CMake 3.29.1 a
non-`.exe` is skipped when `--help` fails or its output says `Pure-Perl`
(Strawberry Perl's shim). `uvp doctor` applies that rule too. The archive needs
a Release build; [installation.md](docs/installation.md#windows-msvc) has the
exact steps.

Run the doctor first. It reports what is present, what is missing, and which
capabilities each gap actually blocks — rather than failing as one monolith:

```bash
uvp doctor --json
```

### Set up your agent

```bash
npx uvp-agents setup
```

To run from a source checkout instead:

```bash
git clone https://github.com/Antruly/uvp
cd uvp
npm ci && npm run build:cached
node scripts/uvp.mjs setup
```

Setup prints every configuration change it intends to make and asks for approval
before writing anything. It backs up existing configuration.

### Ask your agent

> Build me a JSON API on port 8080 with an `/items` collection and a WebSocket
> echo endpoint. Then start it and prove `/items/1` returns 200 with the right
> body, and that the echo endpoint actually echoes.

The agent scaffolds the workspace, builds it, runs it, exercises it, and reports
back a verification bundle. If the build fails, the compiler diagnostics come
back as structured data and the agent can fix them.

### Use the terminal

```bash
uvp init ./svc --name svc --template rest-api --port 8080 --features websocket
uvp build ./svc
uvp run ./svc --port 8080
uvp http GET http://127.0.0.1:8080/items/1 --json
```

`uvp run` detaches by default: the service is still listening after the command
returns, and a later `uvp stop --all` starts a new CLI process whose registry is
empty, so it cannot see it. Stop the pid `uvp run` printed, pass `--no-detach` to
keep the command in the foreground, or use the supervised pass below, which
starts, checks, and stops the service in one call.

Or as one supervised pass that cleans up after itself (one line, so it is
copy-pasteable in `cmd.exe` as well as a POSIX shell; double quotes keep the
JSONPath intact in every shell):

```bash
uvp verify ./svc --port 8080 --request GET /items/1 --assert status=200 --assert "json:$.value=first"
```

## How uvp works

Four stages, each of which produces evidence rather than an assertion.

**1. Describe.** You name a template, a port, and the transport modules you need.
Before anything is written, the requested features are checked against the
libuvcpp build you actually have — read out of its generated `uvcpp_config.h` and
its installed headers, never inferred from its version number. Two 1.7.0 builds
can differ in whether HTTP/3 was compiled in, so a version number is not
evidence.

**2. Generate.** uvp writes a complete CMake project. Where a requested module is
missing, the generated `main.cpp` carries a `#if` guard that names the CMake
option to rebuild libuvcpp with, so the failure is one readable line instead of a
cascade of unknown-identifier errors inside libuvcpp's own headers.

**3. Build and run.** CMake's output is parsed into structured diagnostics
tagged with the phase that produced them, so a header error is distinguishable
from a link error. The service starts under supervision and is considered ready
only when the readiness probe answers — never after a fixed sleep. The `ready`
field reports whether the probe succeeded or the timeout expired.

**4. Exercise and report.** Requests are issued over real sockets, assertions are
evaluated against the real response, and the result is a bundle whose status is
`verified` only when every step that was _attempted_ succeeded. Anything skipped
becomes a residual unknown with a reason attached. Missing coverage is reported
as `unknown`, never as `complete`.

That last rule is the one that shapes everything else. A tool that says
"verified" when it merely did not look is worse than one that says nothing.

## What uvp can do

| Task                                                                                                     | Tools                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Check the toolchain and which libuvcpp modules are present                                               | `uvp_doctor`                                                                                                                                                                                               |
| Scaffold a buildable project (8 templates)                                                               | `uvp_workspace_create`                                                                                                                                                                                     |
| Search, fetch, validate, import, export, and remove template packages, and generate a workspace from one | `uvp_template_search`, `uvp_template_get`, `uvp_template_fetch`, `uvp_template_validate`, `uvp_template_import`, `uvp_template_export`, `uvp_template_remove`; `uvp_workspace_create` (`template_package`) |
| Configure and build with CMake                                                                           | `uvp_build`                                                                                                                                                                                                |
| Install and build a generated Node frontend app                                                          | `uvp_frontend_build`                                                                                                                                                                                       |
| Start a service and wait for it to actually answer                                                       | `uvp_run`, `uvp_run_stop`                                                                                                                                                                                  |
| Drive HTTP/1.1, HTTP/2, and HTTP/3 requests, and report TLS                                              | `uvp_http_request`                                                                                                                                                                                         |
| Probe a WebSocket endpoint                                                                               | `uvp_websocket_probe`                                                                                                                                                                                      |
| Post a SOAP envelope and read the reply                                                                  | `uvp_soap_call`                                                                                                                                                                                            |
| Measure throughput and latency percentiles                                                               | `uvp_load_test`                                                                                                                                                                                            |
| Record a session of exchanges for later reading                                                          | `uvp_capture_start`, `uvp_capture_read`                                                                                                                                                                    |
| Replay a recorded session against a live target                                                          | `uvp_capture_replay`                                                                                                                                                                                       |
| Evaluate assertions against a recorded exchange                                                          | `uvp_assert_exchange`                                                                                                                                                                                      |
| Do all of the above as one supervised pass                                                               | `uvp_verify`                                                                                                                                                                                               |
| Compare two verification reports and see what moved                                                      | `uvp_bundle_diff`                                                                                                                                                                                          |

Templates: `hello-http`, `rest-api`, `websocket-echo`, `websocket-test`,
`soap-service`, `static-files`, `http3-service`, `capi-service`.

`capi-service` is a C++ project that calls libuvcpp's C ABI (`<capi/uvcpp_c.h>`
and `uvcpp_c_*`) rather than `uvcpp_web_app`; it needs `--features capi` and
serves one route, `GET /hello`.

Features: `tls`, `http2`, `http3`, `grpc`, `websocket`, `http-client`, `ws-client`, `socks5`, `tcp`, `udp`, `http-proxy`, `soap`, `db`, `redis`, `capi`, `zlib`, `brotli`, `memory-pool`, `wsdl`, `orm`, `db-mysql`, `db-pgsql`, `db-odbc`, `db-mongodb`. Each maps
to real libuvcpp CMake switches and configuration macros; the mapping is
documented, including the one feature libuvcpp has no switch for.

`grpc` is a header prerequisite, not generated RPC support. libuvcpp 1.15.1
installs `grpc/uvcpp_grpc.h` and `grpc/uvcpp_grpc_server.h` but exposes neither
a `UVCPP_ENABLE_GRPC` CMake option nor a `UVCPP_GRPC_ENABLE` config symbol.
uvp therefore checks the header and advertises no gRPC service or client.

`zlib` and `brotli` enable response compression. A workspace declaring either
turns on `uvcpp_web_app` compression for generated HTTP responses; a build
without that encoder fails `uvp doctor` before configure.

`memory-pool` is a build requirement only: uvp records libuvcpp's
`UVCPP_BUILD_EXPAND` / `UVCPP_ENABLE_MEMORY_POOL` switches but has no generated
public memory-pool API example and claims no measured allocation behavior.
`wsdl` is also a build requirement only; the generated `soap-service` template
writes SOAP envelopes directly and is not a WSDL-generated service.

Most templates start a `uvcpp_web_app`. `http3-service` does not: it is written
against `uvcpp_http_server`, which is the only type in 1.7.0 that can open a QUIC
listener, and it serves one route table over TCP and HTTP/3 at once.

`db` is the one feature that changes what a template keeps. `rest-api` is the
only template with a store, so `--features db` writes it over libuvcpp's
connection pool — SQLite, MySQL or PostgreSQL, from `UVP_DATABASE_URL`, with a
SQLite file in the working directory as the default — in place of its in-memory
map. The routes, status codes and JSON are the same either way. Declaring `db` on
any other template is a build requirement, as every feature is, and no more.

libuvcpp loads MySQL, PostgreSQL, ODBC, Oracle and MongoDB client libraries at
run time and does not bundle them. Before starting a `db` workspace, `uvp run`
checks the connection string: `SQLite` needs nothing extra, while a non-SQLite
URL uses `UVCPP_DB_MYSQL_LIBRARY`, `UVCPP_DB_PGSQL_LIBRARY`,
`UVCPP_DB_ODBC_LIBRARY`, `UVCPP_DB_ORACLE_LIBRARY`, or `UVCPP_DB_MONGOC_LIBRARY` /
`UVCPP_DB_BSON_LIBRARY` when set, or probes the host loader paths. When the
library is absent the run stops with `db_driver_missing` and an actionable
install or environment-variable message rather than failing later inside the
service.

`redis` adds a real Redis client. The `redis-cache` module installs
`GET /cache/:key` and `POST /cache/:key`; `UVP_REDIS_URL` selects the server and
the routes return `503` until the asynchronous connection succeeds, rather than
reporting an absent key that was never read.

`http-client` enables libuvcpp's outbound HTTP/1.1 client. The `http-fetch`
module installs `GET /fetch`, which calls `UVP_FETCH_URL` and returns the
upstream status and bytes. A connect or request failure is a `502`; the target
is configuration, not a caller-supplied URL.

`ws-client` enables the outbound WebSocket client. The `ws-probe` module
installs `GET /ws-probe`, sends one `ping` frame to `UVP_WS_URL`, and returns the
reply. A silent peer is a `504` after the bounded wait.

`socks5` enables the SOCKS5 server. The `socks5-proxy` module starts a
loopback-only listener on `UVP_SOCKS5_PORT` (default `1080`) with CONNECT
enabled and BIND/UDP disabled; it has no authentication and must not be exposed
to a network.

`tcp` and `udp` enable the raw echo listeners. `tcp-echo` listens on
`UVP_TCP_ECHO_PORT` (default `7000`) and writes each read back; `udp-echo`
listens on `UVP_UDP_ECHO_PORT` (default `7001`) and echoes each datagram to its
sender. Both bind `127.0.0.1`.

`http-proxy` enables the HTTP proxy server. `http-proxy` listens on
`UVP_HTTP_PROXY_PORT` (default `8081`) at `127.0.0.1`, with CONNECT and
absolute-URI forwarding enabled and no authentication.

`capi`, `zlib`, `brotli`, `memory-pool`, `wsdl`, `orm`, `db-mysql`, `db-pgsql`,
`db-mongodb` are build requirements: each records the libuvcpp
switch and macro it requires instead of generating code for that library layer.

`orm` accepts `orm-crud`, a single-table CRUD module (`POST /orm/items` and
`GET /orm/items/:id`) backed by `UVP_DATABASE_URL` (default
`sqlite://uvp_orm.db`). It needs libuvcpp's ORM headers, so `uvp doctor` gates it
on 1.15.x and later.

## Template registry

The eight templates above are built in. More templates live in the official
registry, [Antruly/uvp-templates](https://github.com/Antruly/uvp-templates), as
immutable `uvp.template/1` packages: a manifest, a licence, provenance, and a
source tree whose files are each declared with a SHA-256 digest. uvp owns the
package format ([docs/template-packages.md](docs/template-packages.md)); the
registry owns the data and the review that admits a version. Where the two
disagree, uvp wins.

A package is data, not code: nothing in it runs when it is searched, indexed, or
validated. uvp's side is the local store and the seven `uvp_template_*` tools:

```bash
# There is no package server: a checkout is the source for a package.
git clone https://github.com/Antruly/uvp-templates
cd uvp-templates

# Check it, import it into the local store, then generate from it.
uvp template validate ./packages/hello-package/1.0.0
uvp template import ./packages/hello-package/1.0.0 --dry-run
uvp template import ./packages/hello-package/1.0.0
uvp template fetch hello-package@1.0.0
uvp template search --text hello
uvp init ./svc --name svc --template-package hello-package@1.0.0
```

`uvp template search` reads the local store. `uvp template fetch` reads the
registry's `index.json`, downloads the named archive, verifies its digest and
every declared file, and imports the package. The public index is
`https://raw.githubusercontent.com/Antruly/uvp-templates/main/index.json`; if
that host is unreachable, save a reachable mirror once:

```bash
uvp template registry set https://mirror.example/index.json
uvp template fetch hello-package@1.0.0
```

Resolution is `--index-url` > `UVP_TEMPLATE_REGISTRY_URL` >
`~/.uvp/registry.json` > the public index. `uvp template registry` shows the
effective URL and source; `uvp template registry reset` removes the saved value.
`uvp template export` writes a stored package back out in the same layout.

<a id="current-status"></a>

## Current status

uvp is pre-1.0 and under active construction. Being precise about what that
means is more useful than a percentage:

**Working and verified.** The full closure — describe → generate → build → run →
probe → evidence — passes against a real libuvcpp 1.7.0 install for all
templates. The generated projects build via `find_package(uvcpp 1.7.0 CONFIG)`
where a CMake package exists and via `pkg-config` where it does not, because the
prebuilt release archives ship the latter and not the former. The version floor
is enforced on both routes.

A Linux x64 1.11.0 release archive (pkg-config only) also passed the 12 real
toolchain cases, and the separate `uvp-templates` runtime lane passed all seven
packages against the same prefix. 1.7.0 remains the floor and the CI pin; the
1.11.0 sample is compatibility evidence, not a second baseline.

The CLI and the MCP server are both built, and both are exercised as processes
rather than as modules: `tests/boundary/cli/cliContract.test.ts` runs the CLI and
checks what it prints and what it exits with, and
`tests/boundary/mcp/mcpSurface.test.ts` speaks the stdio protocol to the server.
CI runs the same lanes on a clean machine, and its packaged lane also installs the
packed tarball into an empty prefix and runs the CLI's first commands and the MCP
handshake from the installed copy, which is where a file missing from `files[]`
shows up. What each CI lane has _actually_ reported is tracked in
[docs/roadmap.md](docs/roadmap.md) rather than assumed here: the first run that
reached a test at all found four defects and stopped there, and a lane whose
coverage is claimed and not yet seen is marked as such next to it.

The WebSocket probe runs on two stacks: a Node client by default, and libuvcpp's
own client through `uvcpp-probe`, a small C++ program that speaks the C ABI. That
second stack is what answers whether a service uvp generated talks to the stack it
was generated for, since two clients that both claim RFC 6455 can disagree about
everything the RFC leaves open. `uvcpp-probe` is built by `npm run
build:native-probe`, is a separate process rather than a module uvp loads, and is
depended on by nothing uvp generates. `tests/toolchain/nativeProbe.test.ts`
generates a workspace, builds it with the CMake uvp found, starts it, and probes
it with the real binary: what the run reports, what the stack refuses before
anything is spawned, and what a person reads without `--json`.

HTTP/3 is answered the same way, and for the same reason: Node's standard library
has no HTTP/3 client, so `uvp http --http-version 3` goes through `uvcpp-probe`'s
QUIC client — libuvcpp's own, which is the stack a generated service links
against. The same lane is what checks it, so the claim is that one implementation
agrees with itself across the wire rather than that two projects read a spec
alike. Three things this path will not do, and says so instead of guessing:
`http://` is refused because QUIC has no cleartext mode, `verify_tls` is refused
because that client verifies against a CA bundle it is handed or not at all, and
redirects are refused because the probe makes one request. The result reports
`verification: not_checked` rather than a certificate nobody examined, and names
the response headers it read rather than presenting them as the whole set. That
half of the probe exists only when the libuvcpp it was built against has the
HTTP/3 C ABI: without it the probe is still built, complete for WebSocket, and
`--version` reports which exchange is missing and what to change — the install,
not the probe build — so a host without HTTP/3 loses one transport rather than the
whole native stack. See
[the probe's HTTP/3 build gate](docs/roadmap.md#the-probe-s-http-3-build-gate).

The database-backed template is verified as a store rather than as a transport, and
the assertion is a restart: `tests/toolchain/database.test.ts` writes a value
unique to the run, stops the service, starts it again, and reads the value back —
which is the only thing that separates a store from a handler that answers
`{"stored":1}` and forgets. The lane exercises SQLite, the one dialect that needs
nothing else installed; MySQL and PostgreSQL go through the same generated code
and the same driver-loading path, and are not claimed as observed.

**Template packages (0.4.0).** This release defines `uvp.template/1`, a standard
package format for templates, with the local store, deterministic search,
inspect/export, a bounded secret/PII scan, and a read client for the
`uvp.registry/1` index used by the official registry,
[Antruly/uvp-templates](https://github.com/Antruly/uvp-templates). The six CLI
and MCP tools (`uvp_template_*`) and `uvp init --template-package` are available
here: a package's files are rendered with `{{project.name}}`,
`{{project.port}}`, and `{{features}}`, `uvp.json` records
`template_package { id, version, digest }`, and the routes the manifest declares
are reported. The registry does not claim a build-verified package until its
runtime lane is enabled.

**In progress.** The web toolbox — request, WebSocket probe, SOAP call, load
test, capture, assertions — works against any service, not only ones uvp
generates. The toolchain provider _port_ has two implementations: `local` and
`container`. The `remote-ssh` provider is not written; it is blocked on a real
verification route rather than on appetite.

**Releases.** `uvp-agents@0.2.0` was the first published release; `0.3.0` was
published next. `0.4.0` is the current release prepared by release-please. The conventional-commit gate on pull
request titles and the release-please workflow
(`.github/workflows/release-please.yml`, added in #177 for #160) produce the
release PR. Regenerating the derived files on the release PR remains a
maintainer step, by the recorded decision on #160; the publish workflow is
dispatched by hand from the release tag.

The Windows `local-msvc` lane has landed and runs in CI. It exercises the
database refusal case. The parser reads MSVC's `LNK` shape, but only against
documented examples — no test drives a real `link.exe` failure, and the two tests
that drive a real linker still skip there because their fixture is a GNU `ld`.
The rest of that list has landed and is checked: every action under
`.github/` is SHA-pinned with the release named beside it
(`npm run verify:actions`), the tarball packs to the same digest from the tree,
from an unpacked copy at another path, and after a clean rebuild of `dist/`
(`npm run verify:pack-reproducible`), and the release artifacts carry a
machine-readable inventory — `sbom.cdx.json`, CycloneDX 1.5 over the production
dependency closure, regenerated and compared byte for byte inside the gate, and
shipped in the tarball with the notices it agrees with.

See the [roadmap](docs/roadmap.md) for what is planned and the
[testing guide](docs/testing.md) for which lanes exist.

## Worked example

A generated `rest-api` workspace, verified end to end:

```bash
$ uvp verify ./svc --port 8091 --request GET /items/1 \
    --assert status=200 --assert 'json:$.value=first'
```

```
build      succeeded (Debug, unix-makefiles, 4.1s)
libuvcpp   1.7.0 via CMake package (/opt/uvcpp/lib/cmake/uvcpp)
service    listening on 8091, ready after 38ms
exchange   GET /items/1 -> 200 in 2ms
  status_equals 200          pass
  body_json_path_equals $.value=first   pass
status     verified
```

When something is skipped, it says so instead:

```
status     partial
unverified http2 responsiveness — requested feature http2 is not present in the
           installed libuvcpp build (UVCPP_NGHTTP2_ENABLE is 0)
```

## FAQ

<details>
<summary>Why TypeScript, if the output is C++?</summary>

Because the hard part is not the C++. It is the contracts, the code generation,
the diagnostic parsing, and the evidence algebra — all of which change often and
are painful to get right in C++. The C++ that uvp produces is ordinary C++ that
links libuvcpp directly; there is no uvp runtime library in the generated
project and nothing to install alongside it.

This mirrors the engineering split that makes REA work: a replaceable control
plane in TypeScript, with the substrate reached through a narrow, tested
boundary.
</details>

<details>
<summary>Why is a failing build not an error?</summary>

A build that fails is the tool working. The result is the diagnostics, and they
are structured, phase-tagged, and machine-readable. Only the inability to run the
toolchain at all is an error. Conflating the two makes an agent's fix-and-retry
loop indistinguishable from a broken installation.
</details>

<details>
<summary>What does "unknown" mean here?</summary>

It means uvp did not establish the answer, and knows it did not. Every
unestablished question is recorded with a reason — `toolchain_missing`,
`unsupported_by_build`, `cancelled`, `out_of_scope`, and so on. A coverage report
is `complete` only when uvp actually looked at everything in scope.

The distinction that matters: "the build lacks HTTP/2" and "uvp could not
determine whether HTTP/2 is available" are different findings, and only one of
them is true when a probe is missing.
</details>

<details>
<summary>What is the libuvcpp version floor, and why 1.7.0?</summary>

Generated projects require libuvcpp **1.7.0 or newer** through both discovery
routes. 1.7.0 is the most feature-complete release and is the baseline the
templates are verified against. It is a floor rather than a pin because the API
the templates use has been stable across the 1.x line, and pinning would force a
rebuild of libuvcpp for no benefit.

The floor is not a claim that 1.7.0 is the newest build exercised. A Linux x64
1.11.0 archive passed the real-toolchain lane on 2026-11-26; Windows and the
CMake-package route for 1.11.0 have not been sampled.

An older libuvcpp fails the check with the version it found named in the message.
</details>

<details>
<summary>Does uvp work on Windows?</summary>

The generated projects do — the CMake templates branch for MSVC and the CMake
package route works there. The `local` provider is exercised on Windows by the
`windows-toolchain` CI lane with MSVC, where the database refusal case runs.
MSVC `LNK` link failures have a parser format since #142, but it is checked
against documented examples only: no test drives a real `link.exe` failure, and
the two tests that drive a real linker skip there because their fixture is a GNU
`ld`. The doctor reports what it can and cannot establish rather than pretending
otherwise.
</details>

## Documentation

- [Install the C++ toolchain](docs/environment.md) — one-command libuvcpp and
  CMake install, versions, variants, and mirrors
- [Installation and setup](docs/installation.md) — requirements, libuvcpp
  discovery, agent configuration
- [CLI and evidence](docs/cli.md) — every command, output shape, exit status
- [MCP contracts](docs/mcp-contracts.md) — the generated tool catalog
- [Architecture](docs/architecture.md) — layers, dependency direction, the
  provider port
- [Evidence model](docs/evidence.md) — observed, derived, unknown, and how to read
  a verification report
- [libuvcpp feature mapping](docs/libuvcpp-features.md) — what each feature needs
  from a libuvcpp build, verified against 1.7.0
- [Template registry](https://github.com/Antruly/uvp-templates) — the official
  package registry, its index, and the review that admits a version
- [First-release support matrix](docs/support-matrix.md) — what the CI lanes have
  observed, derived, and left unknown
- [Release notes](docs/release-notes.md) — what shipped in the first public
  release and what remains unknown
- [Tool design](docs/tool-design.md) — how a uvp tool boundary is chosen
- [Testing](docs/testing.md) — test depths and real-toolchain lanes

- [Roadmap](docs/roadmap.md) — what is planned and what gates admission
- [Releasing](docs/releasing.md) — the release process
- [AGENTS.md](AGENTS.md) — repository rules for AI agents
- [AI development workflow](docs/agent-workflow.md) — roles, ownership, review, and the approval gate
- [AI engineer operations](docs/ai-engineer-operations.md) — identity, task-taking, and hand-back rules
- [Current development plan](docs/work-plan.md) — current progress, open work, and directions
- [CONTRIBUTING.md](CONTRIBUTING.md) — contribution scope and AI governance

## Brand and resources

The official mark, wordmark and favicon live in [`docs/assets/uvp/`](docs/assets/uvp/):

| Asset                                            | Use                              |
| ------------------------------------------------ | -------------------------------- |
| [`uvp-color.svg`](docs/assets/uvp/uvp-color.svg) | full-colour mark, light surfaces |
| [`uvp-white.svg`](docs/assets/uvp/uvp-white.svg) | dark surfaces and dark mode      |
| [`uvp-black.svg`](docs/assets/uvp/uvp-black.svg) | one-colour print, light surfaces |
| [`uvp-font.svg`](docs/assets/uvp/uvp-font.svg)   | horizontal `uvp agents` wordmark |
| [`uvp-ico.svg`](docs/assets/uvp/uvp-ico.svg)     | favicon / app icon source        |
| [`uvp-brand.png`](docs/assets/uvp/uvp-brand.png) | original brand reference         |

The live site uses the white mark in its header and the mark plus `uvp agents` wordmark for documentation and release material. Keep clear space around the hexagon; do not stretch or recolour it.

## Disclaimer

uvp generates and runs C++ web services on your machine, with your permissions.
Generated services listen on network sockets and, when you ask for it, make
outbound requests. It is your responsibility to know what you are building and
where it is reachable. See [DISCLAIMER.md](DISCLAIMER.md).

## Contributing

Bug fixes, documentation improvements, tests, and new templates are welcome.
uvp is an AI-native project and AI-assisted contributions are expected — every
contribution must still have a human owner who has read the diff and takes
responsibility for it. See [CONTRIBUTING.md](CONTRIBUTING.md) for the AI
contribution policy and [AGENTS.md](AGENTS.md) for the rules that apply to
agents specifically.

## License

[MIT](LICENSE). Third-party components retain their own licenses; see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
