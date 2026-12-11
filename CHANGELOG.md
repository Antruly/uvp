# Changelog

## [0.10.1](https://github.com/Antruly/uvp/compare/uvp-agents-0.10.0...uvp-agents-0.10.1) (2026-12-10)


### Bug Fixes

* refresh generated metadata and format the site ([253d454](https://github.com/Antruly/uvp/commit/253d454eef03fe8ce469045cd37aeea11d159393))
* **release:** allow an explicit milestone marker ([9575398](https://github.com/Antruly/uvp/commit/9575398a6f571e176b3ad573897abb66e13e8ba1))
* **release:** enforce patch-first version policy ([2aa3d54](https://github.com/Antruly/uvp/commit/2aa3d5472ed5d82d7078f29e76a1cd5599bcb169))


### Documentation

* link the Chinese README to the official website ([e92b638](https://github.com/Antruly/uvp/commit/e92b638f014ea0931196e65c0f16622ce13e53c2))
* use the colour mark in the README ([169eeb9](https://github.com/Antruly/uvp/commit/169eeb97f9b2098330c151c97c4a666355283540))


### Continuous Integration

* compile before generating docs ([eb253cb](https://github.com/Antruly/uvp/commit/eb253cb52151a813dd5c51ac06c3c6fb3672a791))
* pin the Pages actions to named releases ([3b01a44](https://github.com/Antruly/uvp/commit/3b01a44e5ffdadb4d99f5de0acea93d70be8aaed))

## [0.10.0](https://github.com/Antruly/uvp/compare/uvp-agents-0.9.0...uvp-agents-0.10.0) (2026-11-27)


### Features

* **template:** save a default registry index URL ([30ecc66](https://github.com/Antruly/uvp/commit/30ecc66082ddd07623d8e240c2a4c5b82cb0342a))
* **template:** save a default registry index URL ([9a21a3a](https://github.com/Antruly/uvp/commit/9a21a3a648f34cc7c8c2ba42669fde594401f557))

## [0.9.0](https://github.com/Antruly/uvp/compare/uvp-agents-0.8.0...uvp-agents-0.9.0) (2026-11-26)


### Features

* **registry:** expose archive fetch through the CLI and MCP ([93ca59a](https://github.com/Antruly/uvp/commit/93ca59aecc2c047c2fb8321e376d04f794be6a96))
* **registry:** fetch and verify a package archive ([78d195a](https://github.com/Antruly/uvp/commit/78d195a175fd48da3eac2c0ed4920b7dc4b47360))
* **registry:** fetch and verify a package archive ([eda8f82](https://github.com/Antruly/uvp/commit/eda8f8247ccd192b7fb7b5371682ad1d77325c76))


### Bug Fixes

* **cli:** exit quietly when stdout closes early ([61931c8](https://github.com/Antruly/uvp/commit/61931c83aaac5c21f3caad860131c23975c51897))
* **cli:** exit quietly when stdout closes early ([9e99699](https://github.com/Antruly/uvp/commit/9e99699deace1f4bb75c3b799ce8f0f111380708))

## [0.8.0](https://github.com/Antruly/uvp/compare/uvp-agents-0.7.0...uvp-agents-0.8.0) (2026-11-26)


### Bug Fixes

* **env:** resolve the absolute PowerShell path on Windows ([34209a9](https://github.com/Antruly/uvp/commit/34209a9920dd7126a81ea50a43543cc097153690))
* **env:** resolve the absolute PowerShell path on Windows ([875cc7a](https://github.com/Antruly/uvp/commit/875cc7a6c2317138a2de6b2e65b7c353af19a59f))

## [0.7.0](https://github.com/Antruly/uvp/compare/uvp-agents-0.6.0...uvp-agents-0.7.0) (2026-11-26)


### Features

* **cli:** install and select the C++ toolchains uvp needs ([1987c3b](https://github.com/Antruly/uvp/commit/1987c3b7c8e9345905d223c944fd097192c9bcf4))
* **cli:** install and select the C++ toolchains uvp needs ([255d54d](https://github.com/Antruly/uvp/commit/255d54dd853f9d427d8adb3018f692c7ce24ad3b))


### Documentation

* name the weekly libuvcpp sample in the support matrix ([2097872](https://github.com/Antruly/uvp/commit/20978728011576cff4d3afe147110bc77e2ece44))
* name the weekly libuvcpp sample in the support matrix ([50b22c7](https://github.com/Antruly/uvp/commit/50b22c7108c1944f2bb79a00b415e7573b4b4a60)), closes [#302](https://github.com/Antruly/uvp/issues/302)
* record libuvcpp 1.11.0 as a sampled build ([d8d56e2](https://github.com/Antruly/uvp/commit/d8d56e2ca9465083597bc8893a883c3465fab3b6))
* record libuvcpp 1.11.0 as a sampled build ([23e3ecf](https://github.com/Antruly/uvp/commit/23e3ecfd8ba32a6842a06953fbdcca5c4c43513c)), closes [#302](https://github.com/Antruly/uvp/issues/302)


### Continuous Integration

* drop the branch-only trigger from the compatibility lane ([6b494ff](https://github.com/Antruly/uvp/commit/6b494ffc45604710475fbb0873b17cdfde058170))
* sample the newest libuvcpp release weekly ([0d5d673](https://github.com/Antruly/uvp/commit/0d5d673babc7167a32db295147f4e758b374e710))
* sample the newest libuvcpp release weekly ([bbc28d6](https://github.com/Antruly/uvp/commit/bbc28d67856017324a89adccf5796684fe96b7c7))

## [0.6.0](https://github.com/Antruly/uvp/compare/uvp-agents-0.5.0...uvp-agents-0.6.0) (2026-11-26)


### Features

* **registry:** accept published package archives in the index ([abfeac5](https://github.com/Antruly/uvp/commit/abfeac50ddbedf8fcf5ce38ddf491431d8879fed))
* **registry:** accept published package archives in the index ([a36802c](https://github.com/Antruly/uvp/commit/a36802cc38eda7b14b5360bb4a61ca48dc3d3d75))


### Bug Fixes

* **ci:** fetch pkgconfiglite with curl for canonical bytes ([59c08c7](https://github.com/Antruly/uvp/commit/59c08c77fea6f980082ca0e6c629edc4a9ab7675))
* **ci:** normalize the downloaded pkg-config path before use ([0ce6dd8](https://github.com/Antruly/uvp/commit/0ce6dd8defb5e2d7634d244b93079bde763d385f))
* **ci:** pin the pkgconfiglite archive instead of Chocolatey ([ee2bb8b](https://github.com/Antruly/uvp/commit/ee2bb8b703caa810eea94a95daceabedc0d214ac))
* **ci:** pin the pkgconfiglite archive instead of Chocolatey ([d1154da](https://github.com/Antruly/uvp/commit/d1154dab4bd8180cc652dd0c2b501f230cccc084))

## [0.5.0](https://github.com/Antruly/uvp/compare/uvp-agents-0.4.0...uvp-agents-0.5.0) (2026-11-25)


### Features

* **run:** report the exit status when a service dies before readiness ([5d0a3da](https://github.com/Antruly/uvp/commit/5d0a3da654f4272dea6bcc84437f7bd5a9d018e8))
* **run:** report the exit status when a service dies before readiness ([a5ce0dd](https://github.com/Antruly/uvp/commit/a5ce0dd2a3524a2285a878d0076550ca79e0e661))
* **web:** report response headers in wire order for HTTP/1.1 ([3bdc07b](https://github.com/Antruly/uvp/commit/3bdc07b385accd49c8e019df761225903fd43780))
* **web:** report response headers in wire order for HTTP/1.1 ([f32bc23](https://github.com/Antruly/uvp/commit/f32bc23daf3b30db27fc333d83dddfae4fd3ede4))


### Bug Fixes

* **contracts:** declare the libuvcpp install uvp_build reports ([0754eb2](https://github.com/Antruly/uvp/commit/0754eb2aca3d5e2a512883d2c225c03599ed1ed7))
* **contracts:** declare the libuvcpp install uvp_build reports ([4d5c0a4](https://github.com/Antruly/uvp/commit/4d5c0a4468d7e8bd01cb569f115306c0b1d4b19e))
* **templates:** emit the transitive loader tag so prebuilt libuvcpp starts ([d6669c9](https://github.com/Antruly/uvp/commit/d6669c9b3444829f5865dda8577d72cf5c5f4b88))
* **templates:** emit the transitive loader tag so prebuilt libuvcpp starts ([f111789](https://github.com/Antruly/uvp/commit/f111789b22e0c06e1a0437ad728e8b7b0e070374))
* **templates:** record frontends for template-package apps ([ba9c58f](https://github.com/Antruly/uvp/commit/ba9c58f524ea072283a09ebf7fc79b344e209493))
* **templates:** record frontends for template-package apps ([21c290a](https://github.com/Antruly/uvp/commit/21c290aa86763b2a0a92affcd5eba49cfc222be7)), closes [#290](https://github.com/Antruly/uvp/issues/290)
* **toolchains:** bind the build to the libuvcpp discovery reported ([7777f4f](https://github.com/Antruly/uvp/commit/7777f4f42dd238caa4f88786a3cafdc33a2742a1))
* **toolchains:** bind the build to the libuvcpp discovery reported ([af63ee4](https://github.com/Antruly/uvp/commit/af63ee446ad8667d7dfe39f1f74ab54128e81f10)), closes [#295](https://github.com/Antruly/uvp/issues/295)
* **toolchains:** discover libuvcpp installed under usr/ ([cdaf0e7](https://github.com/Antruly/uvp/commit/cdaf0e775d5bdb63599fe6a52aa1df697e2edf33))
* **toolchains:** discover libuvcpp installed under usr/ ([1e533a5](https://github.com/Antruly/uvp/commit/1e533a5814c5f78ee1f23982f42529f1fea89eb6)), closes [#289](https://github.com/Antruly/uvp/issues/289)


### Documentation

* link the official template registry and show the package flow ([bf1d6ca](https://github.com/Antruly/uvp/commit/bf1d6ca77434b200a0b1ed67ed8730cdd37a0655))
* link the official template registry and show the package flow ([de8d252](https://github.com/Antruly/uvp/commit/de8d25225c779e21a178b0835b7f5fc7fe74888e)), closes [#293](https://github.com/Antruly/uvp/issues/293)


### Tests

* **run:** cover the branch where the service dies by signal ([a2ad225](https://github.com/Antruly/uvp/commit/a2ad2252ec55e7f0f7795cacf9fecf427deba3da))
* **run:** cover the branch where the service dies by signal ([2610fcd](https://github.com/Antruly/uvp/commit/2610fcdd06275388b73966eab57ec751241446c4))
* **run:** keep the launch suite inside its lint budget ([4adf419](https://github.com/Antruly/uvp/commit/4adf419d6c33eb30a099a769c5168eaaebf55d45))
* **run:** make the readiness cases name the binary they wrote ([b3bd315](https://github.com/Antruly/uvp/commit/b3bd315f11c7be38a567841408154d34bc6fb739))

## [0.4.0](https://github.com/Antruly/uvp/compare/uvp-agents-0.3.0...uvp-agents-0.4.0) (2026-10-18)


### Features

* **templates:** expose the template store as CLI and MCP tools ([a58e644](https://github.com/Antruly/uvp/commit/a58e644e1f8676c10ac2ee138e35a7db8e8c57c2))
* **templates:** expose the template store as CLI and MCP tools ([962a5ff](https://github.com/Antruly/uvp/commit/962a5fff46189f9cbe380a3e033161837a149d88))
* **templates:** generate a workspace from a stored template package ([f12049f](https://github.com/Antruly/uvp/commit/f12049fb2c77ee7e96df73d9b89fb3090efb98cf))
* **templates:** generate a workspace from a stored template package ([538e189](https://github.com/Antruly/uvp/commit/538e189d90573f76b26db2551d98a91afdee4c14)), closes [#271](https://github.com/Antruly/uvp/issues/271) [#236](https://github.com/Antruly/uvp/issues/236)
* **templates:** generate a workspace from a stored template package ([#272](https://github.com/Antruly/uvp/issues/272)) ([f12049f](https://github.com/Antruly/uvp/commit/f12049fb2c77ee7e96df73d9b89fb3090efb98cf))
* **workspace:** build Node frontend apps with an explicit command ([6a0d7fa](https://github.com/Antruly/uvp/commit/6a0d7faca0f1a4d36fd7716f9cce9cbbcf2990e5)), closes [#238](https://github.com/Antruly/uvp/issues/238)
* **workspace:** generate and build Node frontend apps ([fcb8f77](https://github.com/Antruly/uvp/commit/fcb8f7754203e54ffb9b2ee5a334f57f05c82772))
* **workspace:** generate built-in static frontends from a selection ([0494ed2](https://github.com/Antruly/uvp/commit/0494ed20865360bea271c15ebe0f750365f981c1))
* **workspace:** generate built-in static frontends from a selection ([4542a53](https://github.com/Antruly/uvp/commit/4542a53c4bb3609778fd5ba3fb40e00b596145d6)), closes [#237](https://github.com/Antruly/uvp/issues/237)
* **workspace:** generate Node frontend apps from a selection ([a36b745](https://github.com/Antruly/uvp/commit/a36b745a064d8315c8b77633bdbfa780da209b28)), closes [#238](https://github.com/Antruly/uvp/issues/238)


### Bug Fixes

* **cli:** say the build failed when an earlier dist/ still exists ([49cbf23](https://github.com/Antruly/uvp/commit/49cbf239430503c93877d0c87d603314a5c940bc))
* **contracts:** name the package tree, not a suite ([4ecfb32](https://github.com/Antruly/uvp/commit/4ecfb322cf1df1dcd5a6ee321a5ebb590982445f))
* **docs:** name the exit-2 template store failures ([f17f9cc](https://github.com/Antruly/uvp/commit/f17f9cca78e9adde687131bafe80a6ff204d5732))
* **docs:** name the exit-2 template store failures ([7e62fac](https://github.com/Antruly/uvp/commit/7e62fac02283181bd255d3c93c7f10267a9285cf)), closes [#269](https://github.com/Antruly/uvp/issues/269)
* **docs:** separate a held lock from the exit-1 refusals ([8071eec](https://github.com/Antruly/uvp/commit/8071eec5ce9da908b4127a5cf75d42e236bc647f)), closes [#269](https://github.com/Antruly/uvp/issues/269)
* **frontends:** align the generated project with its review notes ([9fc15e7](https://github.com/Antruly/uvp/commit/9fc15e78216110a7fe2c2f88ad869b7fe7df729e))
* **frontends:** distinguish a withdrawn or silent probe from a missing Node ([1a7af8d](https://github.com/Antruly/uvp/commit/1a7af8db527ccbe1ac7a6aa3a3d4e26bc4153d23))
* **frontends:** resolve the committed lockfiles from the public registry ([ffaaac5](https://github.com/Antruly/uvp/commit/ffaaac5f3a9fe26981f7d244cd99c44bbcb86767))
* **templates:** accept the routes a registry index mirrors ([b59e081](https://github.com/Antruly/uvp/commit/b59e081a6f0dc5833e846b41a8156a9b0e9f4505))
* **templates:** answer the store's failures in the error contract ([8da47b5](https://github.com/Antruly/uvp/commit/8da47b5acfd97be1db358c9a170bbb2433e0de2b))
* **templates:** answer the store's failures in the error contract ([5641454](https://github.com/Antruly/uvp/commit/5641454de29e683dc5f7bf73544ee5e1dad25d29)), closes [#264](https://github.com/Antruly/uvp/issues/264) [#263](https://github.com/Antruly/uvp/issues/263)
* **templates:** record what the template tools examined ([cb4e765](https://github.com/Antruly/uvp/commit/cb4e765f0920cc050ac35238f7a93755ed8d8dd8))
* **templates:** record what the template tools examined ([05b1254](https://github.com/Antruly/uvp/commit/05b1254befd958901cd024c83e41b06a8961f98e)), closes [#265](https://github.com/Antruly/uvp/issues/265) [#263](https://github.com/Antruly/uvp/issues/263)
* **templates:** refuse control characters in a route ([23fbf0b](https://github.com/Antruly/uvp/commit/23fbf0b6c080a5afb781ac46509ab6538e5187e3))


### Documentation

* correct the tool count and the frontend build's written files ([91dfab6](https://github.com/Antruly/uvp/commit/91dfab649b3983623effb4893fcd41b771b78f06))
* **workspace:** address the static-frontend review notes ([f09d5b2](https://github.com/Antruly/uvp/commit/f09d5b27fa797472048ed2a8bc5edb78d5ab54d0)), closes [#237](https://github.com/Antruly/uvp/issues/237)


### Tests

* **conformance:** exercise the frontend build with Node present and absent ([eeeb4ab](https://github.com/Antruly/uvp/commit/eeeb4abca6db7f1a11a3f97aff371baa15e956cb))
* **frontends:** assert the generated Node range and lockfile identity ([0d00a1c](https://github.com/Antruly/uvp/commit/0d00a1c174bcc377a0d9a6f6e56c65c59fde040c))
* **frontends:** expect the host's npm spelling at the boundary ([8d1c3dc](https://github.com/Antruly/uvp/commit/8d1c3dc4e278e94a806261467c69261be140cc0b))


### Continuous Integration

* **release:** mirror GitHub Packages automatically when release-please publishes ([d09b48d](https://github.com/Antruly/uvp/commit/d09b48d477b1f22482a8ef459c91a5b801afecad))
* **release:** mirror GitHub Packages automatically when release-please publishes ([1ef7677](https://github.com/Antruly/uvp/commit/1ef76775bb65706510747ea40f83234fa36f85a4))

## [0.3.0](https://github.com/Antruly/uvp/compare/uvp-agents-0.2.0...uvp-agents-0.3.0) (2026-10-18)


### Features

* **doctor:** require pkg-config on the archive route and surface its remedy ([c4475d2](https://github.com/Antruly/uvp/commit/c4475d288b12b343b6abdb2501d6abba8d059b84))
* **doctor:** require pkg-config on the archive route and surface its remedy ([f95400b](https://github.com/Antruly/uvp/commit/f95400bb9eba6f7c69d5c649062f0f763e070eff))
* **domain:** add the uvp.template/1 manifest schema and validator ([dd454a7](https://github.com/Antruly/uvp/commit/dd454a7ecbd3cafb78f9be706ae3effe6eb9a2d3))
* **domain:** add the uvp.template/1 manifest schema and validator ([c6b1908](https://github.com/Antruly/uvp/commit/c6b190807467504b9f14d6f4a1bb82624b398ba2)), closes [#236](https://github.com/Antruly/uvp/issues/236)
* **init:** add the evidence-log module with a recorded payload policy ([be99c25](https://github.com/Antruly/uvp/commit/be99c25314f50ea83771017369d4dda39fd77aa4))
* **init:** add the evidence-log module with a recorded payload policy ([78d183a](https://github.com/Antruly/uvp/commit/78d183a8970460b0cb2a487a3e3e559b2351c05e))
* **init:** compose application modules into generated workspaces ([804efbe](https://github.com/Antruly/uvp/commit/804efbeccfd13a7b1cf619a0c7dacce8f49a363e))
* **init:** compose application modules into generated workspaces ([5c17d11](https://github.com/Antruly/uvp/commit/5c17d11bc4387acd7d1abb407015bc03eff2e6dd))
* **registry:** read, cache, and search the template registry index ([a8791a4](https://github.com/Antruly/uvp/commit/a8791a4665ca53555fcacaddfc5c1ad18ac5e8db))
* **registry:** read, cache, and search the template registry index ([bfafd17](https://github.com/Antruly/uvp/commit/bfafd177e0502efd04f7ac022bae4f36410476af))
* **search:** add deterministic template search over the local store ([e274a51](https://github.com/Antruly/uvp/commit/e274a5146aa69629715c42f4ade5ffcacb9c355c))
* **search:** add deterministic template search over the local store ([fd073db](https://github.com/Antruly/uvp/commit/fd073db4084df0a471148b2d02b72d05a5486c4a))
* **store:** add the local template package store ([b5abe0b](https://github.com/Antruly/uvp/commit/b5abe0b70c974e02c670237b96c51bbb709ec618))
* **store:** add the local template package store ([9672605](https://github.com/Antruly/uvp/commit/9672605985795976bdbd89cbab811ad31f4e81aa))
* **store:** export, inspect, and scan template packages ([20de099](https://github.com/Antruly/uvp/commit/20de09948bfbe4afa1c83d9f96b80b23f6f10562))
* **store:** export, inspect, and scan template packages ([65aa184](https://github.com/Antruly/uvp/commit/65aa18479648dc43cd008c8530b0b6b44aaeb15a))
* **templates:** add a websocket-test console template ([730992a](https://github.com/Antruly/uvp/commit/730992a3d24cce8f3aa54f30d1f598ccf2d2f715))
* **templates:** add a websocket-test console template ([37ff885](https://github.com/Antruly/uvp/commit/37ff885c472e2efea7e30af7b6cc8fbe6f27ee1a))
* **workspace:** report the routes a generated service registers ([43f4d69](https://github.com/Antruly/uvp/commit/43f4d69c09e5a2092a0d388c014047b5452906f2))
* **workspace:** report the routes a generated service registers ([1cc6ea6](https://github.com/Antruly/uvp/commit/1cc6ea699839b81e1ad3a4083ca125fd8f29d3be)), closes [#221](https://github.com/Antruly/uvp/issues/221)


### Bug Fixes

* **doctor:** name how to install libuvcpp when discovery finds none ([4726813](https://github.com/Antruly/uvp/commit/472681341c1fa16ec4f077f4ff39fecfd026aea9))
* **doctor:** name how to install libuvcpp when discovery finds none ([262052c](https://github.com/Antruly/uvp/commit/262052c55a9bc763e66818c8bd5b8b6f37534f2e))
* **domain:** close the review notes on the template package schema ([f11e57a](https://github.com/Antruly/uvp/commit/f11e57aa004261a59c528dad1d16e37e5ab977b9))
* **domain:** close the review notes on the template package schema ([1508f7c](https://github.com/Antruly/uvp/commit/1508f7cdd82c3636ed98dde7341ad6689d36ec72)), closes [#236](https://github.com/Antruly/uvp/issues/236)
* **evidence-log:** drive the ring past its bound and clarify the schema ([cb2986b](https://github.com/Antruly/uvp/commit/cb2986b9c49326aad738ce264979cd8485de3b6a))
* **http:** destroy an abandoned HTTP/2 session instead of closing gracefully ([507fd99](https://github.com/Antruly/uvp/commit/507fd99350d82ef429aaf570125efce4e3ae3aad))
* **registry:** accept the generator's index shape and bind the cache to the URL ([285140a](https://github.com/Antruly/uvp/commit/285140af3e75c128691c3ad9732955ffcdf68b0c))
* **release:** check the version from the staged helpers on a bootstrap tag ([04ea6df](https://github.com/Antruly/uvp/commit/04ea6df0dc54cad8f7b0afc9873a7d16986cf8ac))
* **release:** check the version from the staged helpers on a bootstrap tag ([38eff70](https://github.com/Antruly/uvp/commit/38eff704065daebebb708d7971a592aabe202b39))
* **scan:** report a home path whose user name ends the path ([3ae159f](https://github.com/Antruly/uvp/commit/3ae159f4653cca7ec7de2060446d9c42a76d03d1))
* **scan:** report a home path whose user name ends the path ([81ccd94](https://github.com/Antruly/uvp/commit/81ccd94ab752deb290100123c2840e1d16328c17)), closes [#255](https://github.com/Antruly/uvp/issues/255)
* **store:** bound the reader's memory by checking each file's size first ([ffa8350](https://github.com/Antruly/uvp/commit/ffa8350d07cefda0e9eed028313b62a56770c987))
* **store:** bound the reader's memory by checking each file's size first ([934c74d](https://github.com/Antruly/uvp/commit/934c74d58745a6bd1dcf777379668372dcf48ebd))
* **store:** name an unreadable record instead of calling the package invalid ([017a6ff](https://github.com/Antruly/uvp/commit/017a6ff20ad27c0096a3b73f1c7c3798091485b2))
* **store:** name an unreadable record instead of calling the package invalid ([6702581](https://github.com/Antruly/uvp/commit/6702581509db450e43d606a0c4349d0b77e7101e))
* **store:** roll back a package when metadata cannot be published ([7b062a3](https://github.com/Antruly/uvp/commit/7b062a35738fe712a080680c4224efa2687aa981))
* **store:** treat .. as a segment and harden the scan's accounting ([0f57376](https://github.com/Antruly/uvp/commit/0f5737695f9c735fc281871bd8735f6b9d23c072))
* **templates:** compile the generated sources as UTF-8 under MSVC ([4f4b827](https://github.com/Antruly/uvp/commit/4f4b827e88044fab14fc970094eb25b7b27d5ba5))
* **templates:** compile the generated sources as UTF-8 under MSVC ([dd150fe](https://github.com/Antruly/uvp/commit/dd150fe6c472771268d05530f8d8a598ea7e9b4f))
* **templates:** keep the websocket-test log parseable and its console upgradable ([46431b8](https://github.com/Antruly/uvp/commit/46431b87192ced4f82f8b65f35b4b2df1e25bd42))
* **toolchain:** explain a runtime-only libuvcpp package ([8141304](https://github.com/Antruly/uvp/commit/8141304c9bc812baa515a09ac9f8ba7b3aefe95b))
* **toolchain:** explain a runtime-only libuvcpp package ([915cb3d](https://github.com/Antruly/uvp/commit/915cb3d60522bb6972329b2bc66cf87682889fce)), closes [#213](https://github.com/Antruly/uvp/issues/213)
* **toolchain:** find an installed MSVC that is not on PATH ([3930a7b](https://github.com/Antruly/uvp/commit/3930a7b5bf5910993e7c40d15edb6a04611af7fd))
* **toolchain:** find an installed MSVC that is not on PATH ([11cb1d5](https://github.com/Antruly/uvp/commit/11cb1d5b8320fed7f953991f3bb7ef51466d0a79))
* **toolchains:** ask the pkg-config question CMake's FindPkgConfig asks ([d1ca987](https://github.com/Antruly/uvp/commit/d1ca98719917d7cd2d9121ca1ec8e05c2dc371fd))
* **toolchains:** gate the pkg-config validator at CMake 3.29.1 ([72ca40e](https://github.com/Antruly/uvp/commit/72ca40eaa2593ab77c6d82b2ebde2ff3c3ae636a))
* **toolchains:** run a batch pkg-config candidate through cmd ([33e6494](https://github.com/Antruly/uvp/commit/33e6494cabc2dcb01e29ba22c357be96a9349bcf))
* **web:** bound the WebSocket opening handshake and settle an aborted response ([81a7ea8](https://github.com/Antruly/uvp/commit/81a7ea8dbfe6d0c741bf61fc0f7097564b8cc78d))
* **web:** destroy the pre-upgrade request when the handshake deadline fires ([5be6fbb](https://github.com/Antruly/uvp/commit/5be6fbb64acbf2632e08b7bd5315e778e881f407)), closes [#182](https://github.com/Antruly/uvp/issues/182)


### Code Refactoring

* **domain:** drop the unread staticPrefix field ([3bccfe5](https://github.com/Antruly/uvp/commit/3bccfe5c19f69fc949cf71c4a3f7fb491e1569ac))
* **domain:** drop the unread staticPrefix field ([4a93335](https://github.com/Antruly/uvp/commit/4a933353a94de20f2b5a217a889afff57f1311aa))


### Documentation

* check, docs:build, and oxfmt pass on this tree. ([c868f4d](https://github.com/Antruly/uvp/commit/c868f4dc030a16cf5bc63cd6f5891ba039c5aaf5))
* **cli:** name the Git Bash/MSYS path-conversion workaround ([b612ac6](https://github.com/Antruly/uvp/commit/b612ac653dd391e899ea9e9cf082c48c7f9976cd))
* **cli:** name the Git Bash/MSYS path-conversion workaround ([ca21a44](https://github.com/Antruly/uvp/commit/ca21a44921209a3e30c4a17a069bfd4b5540a06c))
* **installation:** clarify local and global installs when uvp is not found ([44f980f](https://github.com/Antruly/uvp/commit/44f980f7f184cc02b8573649f78078549a499751))
* **installation:** clarify local and global installs when uvp is not found ([cda1469](https://github.com/Antruly/uvp/commit/cda1469f06b0f08fe2076c3794498c2e8dcec107)), closes [#215](https://github.com/Antruly/uvp/issues/215)
* **registry:** state the proxy limitation of the default transport ([64ac69a](https://github.com/Antruly/uvp/commit/64ac69a651205483429e095ee0e2c1ba032de4c7))
* **release-notes:** draft the first-release notes and upgrade guidance ([2944b95](https://github.com/Antruly/uvp/commit/2944b95b8567fcaddbc15c48de66b7b58b7c736c))
* **release-notes:** draft the first-release notes and upgrade guidance ([3c4e413](https://github.com/Antruly/uvp/commit/3c4e413d105896df8ce882366dd76d00013054f2))
* **release:** attribute the bootstrap choice to its recorded author ([753f6cd](https://github.com/Antruly/uvp/commit/753f6cd0d469213be2b419e86ffd27be21b23a35))
* **release:** prepare the MCP registry entry and check it against the package ([368229f](https://github.com/Antruly/uvp/commit/368229f66cdb612bd341c083749e3c9bf748e8c0))
* **release:** prepare the MCP registry entry and check it against the package ([0fc6b11](https://github.com/Antruly/uvp/commit/0fc6b11e73fa15eadb04c9815e2ede89c3ccdfcc)), closes [#162](https://github.com/Antruly/uvp/issues/162)
* **release:** record the observed 0.2.0 GitHub Packages mirror ([eba81cd](https://github.com/Antruly/uvp/commit/eba81cd28bbdca5901b7e9a8607d41a831c53ffc))
* **release:** record the observed 0.2.0 GitHub Packages mirror ([c868f4d](https://github.com/Antruly/uvp/commit/c868f4dc030a16cf5bc63cd6f5891ba039c5aaf5)), closes [#207](https://github.com/Antruly/uvp/issues/207)
* **release:** record the observed 0.2.0 publish and the open follow-up ([b039c19](https://github.com/Antruly/uvp/commit/b039c19ff1f211f5323b72bb2cfae221a8ee4779))
* **support-matrix:** record what the first-release lanes observed ([becfeb5](https://github.com/Antruly/uvp/commit/becfeb57ae940738bd6a2f6b56a5685183e4c092))
* **work-plan:** correct the release and [#184](https://github.com/Antruly/uvp/issues/184) facts after review ([5f16565](https://github.com/Antruly/uvp/commit/5f1656534697c0520847df05c631fa0559bfc6be))
* **work-plan:** record the npm publish and support-matrix prep PRs ([4dd0315](https://github.com/Antruly/uvp/commit/4dd0315fdfbdca39c76b6b8718b7772d0520abf9))
* **work-plan:** record the release PR and post-release lanes ([614d9a1](https://github.com/Antruly/uvp/commit/614d9a175abb0837c8de09a601cc3e6726659816))
* **work-plan:** record the release PR and post-release lanes ([b4f155e](https://github.com/Antruly/uvp/commit/b4f155ef6b6148d804fb7e7430e0ccf72d01d167)), closes [#189](https://github.com/Antruly/uvp/issues/189)
* **work-plan:** record the release prep claims ([ea77788](https://github.com/Antruly/uvp/commit/ea7778802d5ccb772f2e48328d0dec7243f8678d))
* **work-plan:** refresh the snapshot after the merged prep PRs ([260d448](https://github.com/Antruly/uvp/commit/260d448e08e5904b206758b3f1a29cd1d1c4ec64))
* **work-plan:** refresh the snapshot after the release-tooling merges ([9cd5bb9](https://github.com/Antruly/uvp/commit/9cd5bb9865d77d5aaf02d1848775475f76051f8a))
* **work-plan:** refresh the snapshot after the release-tooling merges ([8f87e7f](https://github.com/Antruly/uvp/commit/8f87e7f2bf6c87255c957f1071834995c87b18e8))


### Tests

* **acceptance:** prove the published package onboards an agent ([65be960](https://github.com/Antruly/uvp/commit/65be960cc89de5e64aa7841e6739aa7d142102a1))
* **acceptance:** prove the published package onboards an agent ([5816a0b](https://github.com/Antruly/uvp/commit/5816a0b526e1d1d6085d626c40f99c477f3dbdc9)), closes [#163](https://github.com/Antruly/uvp/issues/163)
* **conformance:** retry a launch only when a stranger owns its port ([23485a2](https://github.com/Antruly/uvp/commit/23485a282c8f35977f8959aaf1c45920ab417690))
* **conformance:** retry a launch only when a stranger owns its port ([083c7bc](https://github.com/Antruly/uvp/commit/083c7bc04f29629c32aec99a3b23b3c71c654f77))
* **toolchain:** keep the provider test off the caller's search paths ([73058c3](https://github.com/Antruly/uvp/commit/73058c31d31da4282548f36e1e5c718346287b30))
* **toolchain:** keep the provider test off the caller's search paths ([69f2cea](https://github.com/Antruly/uvp/commit/69f2cead6926ef37713ae08279949715913ce66a)), closes [#210](https://github.com/Antruly/uvp/issues/210)
* **workspace:** check the route table against the source in both directions ([20b89c2](https://github.com/Antruly/uvp/commit/20b89c26e0574739bd5782a53e2dbb0c7e38ae71))


### Continuous Integration

* **release:** bootstrap GitHub Packages for pre-helper tags ([79b40b3](https://github.com/Antruly/uvp/commit/79b40b314a0d902656c6d0c8f2931b66266ed2d2))
* **release:** bootstrap GitHub Packages for pre-helper tags ([2a2a142](https://github.com/Antruly/uvp/commit/2a2a142521ec296407c8840e538c89a1e29c0c39))
* **release:** keep the prepare lifecycle out of pack JSON ([7b70359](https://github.com/Antruly/uvp/commit/7b703598cf0de2eec42ac9b57bf2c76dede19f9a))
* **release:** keep the prepare lifecycle out of pack JSON ([f269e9b](https://github.com/Antruly/uvp/commit/f269e9bd3bd8ddb506cd72e757cebc3daea4f76b))
* **release:** publish a release tag from a manual dispatch ([c0adf7f](https://github.com/Antruly/uvp/commit/c0adf7f16a37c6464c52a2f0755cb5de34ab0a84))
* **release:** publish a release tag to npm from a manual dispatch ([40b2765](https://github.com/Antruly/uvp/commit/40b276580cfc37114b76ad7f767f268d284bfb95))
* **release:** publish a scoped GitHub Packages mirror ([5065609](https://github.com/Antruly/uvp/commit/5065609efc10994d276de1305bba3d3ffe651854))
* **release:** publish a scoped GitHub Packages mirror ([ece06d7](https://github.com/Antruly/uvp/commit/ece06d739f202d71132c149779954e2eee86b544))
* **windows:** record CMake's version and describe the .bat validator ([3d139f0](https://github.com/Antruly/uvp/commit/3d139f06bfe08acd3f00049925361fbd2f136cdd))

## [0.2.0](https://github.com/Antruly/uvp/compare/uvp-agents-0.1.0...uvp-agents-0.2.0) (2026-10-17)


### ⚠ BREAKING CHANGES

* **toolchain:** a `uvp.json` that already carried a `toolchain` field was ignored before and is honoured now, so such a workspace changes where it is built. `uvp_verify` refuses one until the call passes `toolchain: "local"`.
* **web:** `uvp_assert_exchange`'s output replaces the `passed` and `failed` counters with `satisfied`, `unmet` and `undetermined`, drops `not_evaluated[]` in favour of rows carrying `status`, and replaces each `results[]` row's `passed: boolean` with `status: "satisfied" | "unmet" | "undetermined"`. The assertion engine's `AssertionOutcome` changes with it. `docs/public/tool-catalog.json` and the shipped skill are regenerated from the contracts.
* **soap:** `uvp_soap_call`'s input schema gains `max_body_bytes`. Nothing behind it breaks — the default is the number that was fixed before it, so a call a caller already writes sends the same request and gets a byte-identical answer — but a change to an existing tool's input schema is breaking by `docs/releasing.md`'s compatibility promise, and the reason is the reader it names: a client that cached the input schema and compares it against the catalog now finds a property its copy does not have, and a failed schema comparison has to be looked at whether or not anything broke behind it.
* **web:** `base64` appears beside a lossy `text` where it did not before, and on `uvp_soap_call`'s body the field is new. Both output schemas are closed (`additionalProperties: false`), so a client that cached the previous schema and validates against it rejects a body carrying a field that schema did not declare — the reader `docs/releasing.md` promises to keep working.
* **web:** `uvp_http_request` and `uvp_soap_call` gain `text_lossy` on their body object, optional, and it is breaking anyway: the catalog's objects carry `additionalProperties: false`, so a client that cached the previous output schema and validates against it rejects a body that now carries the field. That is the reader `docs/releasing.md` promises to keep working, which is why the commit is marked rather than filed as the additive change the shape of it suggests. A caller whose text is the bytes reads nothing new, which is the ordinary case; when it is not, the field names whether the peer's bytes or a cap of the caller's caused it.
* **tls:** `uvp_http_request`'s `tls` object no longer carries `verified` or `errors`. `verification` is one of `verified`, `failed`, `not_checked`, or `undetermined`, and `reason` carries the failing code when there is one. A caller reading `tls.verified` reads `tls.verification === "verified"`; a caller reading `tls.errors` reads `tls.reason`, which is present exactly when OpenSSL had something to say. A certificate this client will not accept now exits 2 as `target_unavailable` rather than 1 as `endpoint_unreachable`, and is no longer `retryable`.
* `uvp_websocket_probe` no longer always returns `handshake`. On the native stack it is absent, because the C ABI does not report the upgrade response; a caller that reads `handshake.status` must now handle its absence, which is a statement about the stack rather than a malformed result, and `not_observable` says which other fields the same stack cannot fill. The tool also declares `spawnsProcess: true` unconditionally — the effect set is a closed set of booleans and cannot express "only when `--stack libuvcpp` is used" — so a caller that treated this tool as one that runs nothing must not.

### Features

* **ci:** check that the published tarball is reproducible ([ab57236](https://github.com/Antruly/uvp/commit/ab5723688397c322988b46f40a2272dbd181e199))
* **ci:** fail a docs page that Vue would interpolate ([a68c284](https://github.com/Antruly/uvp/commit/a68c284df8cf90da08daae472a71011981ab4a5e))
* **cli:** answer `--version`, which three documents already promised ([80f1f3c](https://github.com/Antruly/uvp/commit/80f1f3c29826392e1e5adb2517a8074652ac62b4))
* **db:** back rest-api with libuvcpp's pool when the db module is declared ([d42ed51](https://github.com/Antruly/uvp/commit/d42ed51d3ecae41ddbf737ac34e0f1a5210ebc63))
* **doctor:** a workspace's toolchain is the one the doctor reports ([7455038](https://github.com/Antruly/uvp/commit/74550383fa091922f97a8bd9880bbfa2bd55a1a2))
* give capture an explicit recording limit, and refuse what it cannot forward ([5a657f9](https://github.com/Antruly/uvp/commit/5a657f90615a8dd3506fa12b9f16f8abcb3c6e62))
* **http2:** carry the negotiated protocol from the template through the probe ([d5239f1](https://github.com/Antruly/uvp/commit/d5239f19590a00589738f54e9691e2f0855a478f))
* **http3:** ask over HTTP/3, and generate a service that answers it ([bfd6bf4](https://github.com/Antruly/uvp/commit/bfd6bf4d6d681b6ae5122d67ab98c1c029007c9a))
* **mutation:** classify a sweep's survivors as compiling or refused ([8c391b3](https://github.com/Antruly/uvp/commit/8c391b395378396bfd130b4985d365f7f7c2510a))
* **mutation:** classify a sweep's survivors as compiling or refused ([92fe3b0](https://github.com/Antruly/uvp/commit/92fe3b056fe7ddf6ad46d5c2b7e3eb2da7155366)), closes [#56](https://github.com/Antruly/uvp/issues/56)
* **mutation:** print what the sweep's kills rest on ([554a255](https://github.com/Antruly/uvp/commit/554a255c5220ee75a4cb9f4c21f6a96fa98313eb))
* **mutation:** print what the sweep's kills rest on ([65c5f68](https://github.com/Antruly/uvp/commit/65c5f68ab8c8bc3c8ed981c4308309adde6448aa)), closes [#42](https://github.com/Antruly/uvp/issues/42)
* probe WebSockets through libuvcpp's own client stack ([f414200](https://github.com/Antruly/uvp/commit/f414200abe0e59c698eb745654d3ed212082050e))
* **release:** a bill of materials for what ships, and the files[] promise behind it ([d891cf0](https://github.com/Antruly/uvp/commit/d891cf0105b92e4228d27027d572aa833f8c1941))
* report WebSocket frames where they happened, and answer expectations once ([eed2fa7](https://github.com/Antruly/uvp/commit/eed2fa7d2c0b38ade0a0c9dd16f5217100d74d3d))
* return the load-test timings behind the percentiles, bounded and reported ([4d9c6b2](https://github.com/Antruly/uvp/commit/4d9c6b21dd5319e4a4a2662c009224c6d95e3995))
* **soap:** take the envelope cap from the caller, and keep the digest over the envelope ([10d77a9](https://github.com/Antruly/uvp/commit/10d77a9d676ddce5f68eec3535e60249f659e599))
* **tls:** serve TLS from a generated workspace, and let a pass check it ([969e6fb](https://github.com/Antruly/uvp/commit/969e6fb7bfd6cd116aaafcc86cdcb85fe45633a2))
* **toolchain:** a workspace names the image, and a call only chooses sides ([d432a73](https://github.com/Antruly/uvp/commit/d432a739a62d072984c1e4c2eb14dc05ff51509c))
* **toolchains:** add a run seam and a Windows MSVC lane ([617b001](https://github.com/Antruly/uvp/commit/617b0018e087fe7a71b1a91da0ac6c785948e9c6))
* **toolchains:** build inside a container image, without ever pulling one ([13b07a2](https://github.com/Antruly/uvp/commit/13b07a2b9e915d4f78b899f2ea58c3f83f8b0261))
* **toolchains:** read the linker's failures, and pin the language it says them in ([c48faa7](https://github.com/Antruly/uvp/commit/c48faa7705476840b205cab5ab5026089ee9831d))
* **toolchains:** run the container lane against a real image ([d83e71d](https://github.com/Antruly/uvp/commit/d83e71d70d10d6323917ac9bcd9020651a0b6965))
* **verify:** check the commands the pages name, and run the inventory they point at ([6b48293](https://github.com/Antruly/uvp/commit/6b4829399d94dca568e045e3a1dc05f0be742700))
* **verify:** fail a run whose own reporter flags drop the skip list ([0d8732e](https://github.com/Antruly/uvp/commit/0d8732e5dc3192d5d0c802831826c6278b51c51d))
* **verify:** fail an Actions reference that is not pinned to a commit ([54eed32](https://github.com/Antruly/uvp/commit/54eed32a8feb415e23b01a1e5318e006173cd009))
* **web:** one name for the third state, on the row a caller reads ([aed9ab2](https://github.com/Antruly/uvp/commit/aed9ab2ada6db4a5a5c970a0da3a6d5a53299d21))
* **web:** replay a capture against a live target ([22cb133](https://github.com/Antruly/uvp/commit/22cb13304d7505fa8f67ee2624e985a2e3de8e56))
* **workflows:** compare two verification reports by semantic digest ([6e00e3e](https://github.com/Antruly/uvp/commit/6e00e3ecfc2494a932501c3bac39afd00d47f92b))


### Bug Fixes

* **artifacts:** the fixture names its outputs the way the host does ([7967fed](https://github.com/Antruly/uvp/commit/7967fed5674c25e15332dfe53e77f9cb0af4765b))
* **assertions:** make a non-pattern expectation a check that did not run ([a3ab697](https://github.com/Antruly/uvp/commit/a3ab697c99560f42e34c859916e46ccf9cd62a72))
* **assertions:** make a non-pattern expectation a check that did not run ([1d703ed](https://github.com/Antruly/uvp/commit/1d703ed48ffe1dacdda4ef087635c32d8417e973)), closes [#61](https://github.com/Antruly/uvp/issues/61)
* **assertions:** model the third state instead of laundering it into a verdict ([c658793](https://github.com/Antruly/uvp/commit/c65879311877c96e3793b24d1e2cb31c1847f4ab))
* bound what a capture session holds, and report what it dropped ([b906083](https://github.com/Antruly/uvp/commit/b90608333ae6793e103613a8868af2c7a748991e))
* **capture:** close the proxy a session eviction drops ([f25d24e](https://github.com/Antruly/uvp/commit/f25d24e0887df0c2968af0a5b586cbe811bdd059))
* **capture:** close the proxy a session eviction drops ([8917a1b](https://github.com/Antruly/uvp/commit/8917a1b5217f38a5f21cb73106bb60536784ed70)), closes [#96](https://github.com/Antruly/uvp/issues/96)
* **capture:** name both reasons a replay skips an exchange ([411fba6](https://github.com/Antruly/uvp/commit/411fba6e435ae3e3131c72fe7dd8de7d4a0e7610))
* **capture:** refuse to replay a request body the capture cut short ([a3f94ac](https://github.com/Antruly/uvp/commit/a3f94ac3e4a3bfe0a114ee252f5a90a2f3722e96))
* **ci:** assert what `uvp doctor` answers on a runner with no libuvcpp ([bdeb7e0](https://github.com/Antruly/uvp/commit/bdeb7e0cd0ec94e4437aba2f03187f98a75f52b6))
* **ci:** carry the optional binding the lock file was missing ([ebda64e](https://github.com/Antruly/uvp/commit/ebda64e899e4e753b07fff72f1664dfeda27ab6a))
* **ci:** gate the test job's artifact steps on the code lane ([b6aac39](https://github.com/Antruly/uvp/commit/b6aac39fae9ad1171e41028ddc2931362c3441f1))
* **ci:** give the real-libuvcpp lane a libuvcpp that can build what it tests ([b9cb2d0](https://github.com/Antruly/uvp/commit/b9cb2d07c4fada2095f0d89bcbc897cfbc641a1a))
* **ci:** grade a mutant by the mutation group's exit code, not a per-test plan ([3528e0b](https://github.com/Antruly/uvp/commit/3528e0b7a769b5b464a7be3a24d43bc81286920c))
* **ci:** grade a mutant by the mutation group's exit code, not a per-test plan ([a772ccb](https://github.com/Antruly/uvp/commit/a772ccbb4dd7d8312d8b700d36be400a312d0e57)), closes [#9](https://github.com/Antruly/uvp/issues/9)
* **ci:** let every matching rule select its lanes, and check the table ([dcc84fc](https://github.com/Antruly/uvp/commit/dcc84fcaf4526a59629cff558d2809bd4b66a1c4))
* **ci:** read a commented run: block header as a block, not as the command ([e4deabe](https://github.com/Antruly/uvp/commit/e4deabe8c8b3a6d13e591592b0efbf0daebf8f54))
* **ci:** read the duplication threshold from its config, and refuse an unreadable report ([2468cf0](https://github.com/Antruly/uvp/commit/2468cf07e31eebfb846b3d08e6f2180ea8db5dfe))
* **ci:** refuse an empty duplication table and pin the default config ([ca4d829](https://github.com/Antruly/uvp/commit/ca4d8296ba8c1a297ef7d186aecf495407b4f522))
* **ci:** select every lane when the workflow itself changes ([97a1d39](https://github.com/Antruly/uvp/commit/97a1d398cd43e1876a80e95ae40bd2925044039d))
* **ci:** start oxlint through Node, and let the Windows lane run the gates ([e3889f8](https://github.com/Antruly/uvp/commit/e3889f87970289dd337c81cbc849f621e7f52990))
* **ci:** start oxlint through Node, so the Windows lane can lint ([36fb06e](https://github.com/Antruly/uvp/commit/36fb06ef1ef27e301298fc7fa3e7a7507ff7332d)), closes [#25](https://github.com/Antruly/uvp/issues/25)
* **ci:** start oxlint through Node, so the Windows lane can lint ([#27](https://github.com/Antruly/uvp/issues/27)) ([e3889f8](https://github.com/Antruly/uvp/commit/e3889f87970289dd337c81cbc849f621e7f52990))
* classify transport failures where they happen, and bound the whole call ([5c0ed28](https://github.com/Antruly/uvp/commit/5c0ed28f221d4d078d9ccf354fa50105372b3c3b))
* **cli:** do not call a replay a pass when an exchange was not comparable ([1016da1](https://github.com/Antruly/uvp/commit/1016da1bf4f805afd9e40e94f465e57cec47a20a))
* **cli:** do not call a replay a pass when an exchange was not comparable ([41d4623](https://github.com/Antruly/uvp/commit/41d4623123cd8a0040c48c35f6a9dc03cd0b3b66)), closes [#95](https://github.com/Antruly/uvp/issues/95)
* **cli:** print the cap that truncated a body, not the body's full length ([8becfa4](https://github.com/Antruly/uvp/commit/8becfa4877d757053a003cfe6f9a5c9eb6ee0dd0))
* **cli:** print the cap that truncated a body, not the body's full length ([9d1fc69](https://github.com/Antruly/uvp/commit/9d1fc695909aae232399bcff4a0e59ac5a006486)), closes [#134](https://github.com/Antruly/uvp/issues/134)
* **cli:** refuse a load method the contract does not repeat ([c6647d4](https://github.com/Antruly/uvp/commit/c6647d453d534b3d30c3497370ea5db3b7ad8219))
* **cli:** refuse a load method the contract does not repeat ([bbed429](https://github.com/Antruly/uvp/commit/bbed42963844a8f3d6cade5d3b8bfad2b16f93e7)), closes [#186](https://github.com/Antruly/uvp/issues/186)
* close the gaps the static gates were failing on ([b2b41ed](https://github.com/Antruly/uvp/commit/b2b41ed28082dce4dc76363de110faf27852fe08))
* correct the defects the built test lanes surfaced ([6079442](https://github.com/Antruly/uvp/commit/6079442d0afbd3063ce6da6834a7f360c3c0fd40))
* **docs:** keep Vue from interpolating the workflow expression ([6205c76](https://github.com/Antruly/uvp/commit/6205c767329bd1fa53416ddb4614dccf0dc13605))
* **doctor:** keep a header probe that could not look undetermined ([52569f1](https://github.com/Antruly/uvp/commit/52569f1438629559f08f63abc767aa68e2287254))
* **doctor:** keep walking when one header layout cannot be read ([8d00750](https://github.com/Antruly/uvp/commit/8d0075036483508d520375ec301d8d3b1d6ba436))
* **errors:** split capture_unavailable into capture_listen_failed and capture_not_found ([a0a3dae](https://github.com/Antruly/uvp/commit/a0a3daec10d8d5ec98f9bd21dcf496fe0b546336))
* **http:** carry an HTTP/3 request body's exact bytes ([965d51c](https://github.com/Antruly/uvp/commit/965d51c2e2ba8bbe767b61efb8bacc3c6ea0eb8c))
* **http:** carry an HTTP/3 request body's exact bytes ([dcedddc](https://github.com/Antruly/uvp/commit/dcedddc945a84ae9a55a75396bf356ffc76a965a)), closes [#123](https://github.com/Antruly/uvp/issues/123)
* **http:** forward every caller header on the HTTP/2 path ([3464fe0](https://github.com/Antruly/uvp/commit/3464fe0760d6ad8bbd952aad3f4074cff27ef8a9))
* **http:** forward every caller header on the HTTP/2 path ([559b879](https://github.com/Antruly/uvp/commit/559b879ab00525af735cd9e39a269a874e47d0c1)), closes [#90](https://github.com/Antruly/uvp/issues/90)
* **lint:** stop oxlint from opening the build output it lints beside ([456cc16](https://github.com/Antruly/uvp/commit/456cc1624d74702391b153e5374e1951aa2b4e54))
* **lint:** stop oxlint from opening the build output it lints beside ([9320398](https://github.com/Antruly/uvp/commit/9320398883dae156c3dc52d8de2b3ecf56d4b26f)), closes [#13](https://github.com/Antruly/uvp/issues/13)
* **mutation:** correct the survivor-kind tallies and the gate the docs name ([ef3dfa2](https://github.com/Antruly/uvp/commit/ef3dfa22406f751601ec0bbce041c6fd319df0b6))
* **mutation:** correct the survivor-kind tallies and the gate the docs name ([909e09d](https://github.com/Antruly/uvp/commit/909e09deb9b2c677098aec51ba6d8377f7efa5fc)), closes [#59](https://github.com/Antruly/uvp/issues/59)
* **mutation:** name negative zero and accept a ..foo input file ([5309d21](https://github.com/Antruly/uvp/commit/5309d218bc28a78165fe1e79822d08d87270df02))
* **mutation:** refuse ambiguous configs and report a broken comparison as untrustworthy ([4fcf48b](https://github.com/Antruly/uvp/commit/4fcf48b26c86ed5e1fb5bbd37a214e9f1d64c0b1))
* **mutation:** remove written mutants when a run is refused ([8274fbf](https://github.com/Antruly/uvp/commit/8274fbfb2823643c04a84a9facbd4e0a0d271d30))
* **mutation:** restore the mutated file when SIGHUP ends the run ([036a1be](https://github.com/Antruly/uvp/commit/036a1be0602e6c8ff157197b97a61e6a517c53c9))
* **mutation:** score the sweep the way the metrics package scores it ([c0c9c5b](https://github.com/Antruly/uvp/commit/c0c9c5b950c1194f2aaf42a6a77824c891d0f1cd))
* **mutation:** score the sweep the way the metrics package scores it ([1afc001](https://github.com/Antruly/uvp/commit/1afc001b7f6072c88b6dbf1a781df6dd95e85d85)), closes [#43](https://github.com/Antruly/uvp/issues/43)
* **mutation:** the sweep says it measured nothing rather than printing a score ([1b6c49a](https://github.com/Antruly/uvp/commit/1b6c49a05961d50cb74502770223928604125448))
* **mutation:** validate a survivor's location against the embedded source ([c0dbcdf](https://github.com/Antruly/uvp/commit/c0dbcdfb52732f3325f35d54e5d1f042d36d0f00))
* **native-probe:** build the HTTP/3 exchange only where the install has it ([9a4a8a2](https://github.com/Antruly/uvp/commit/9a4a8a2045424848074719ac52b166876b42a43d))
* report a stopped call as cancelled, not as a finding about its subject ([81b7959](https://github.com/Antruly/uvp/commit/81b795904370af458c37b585ac8bc47f030d23e7))
* **runtime:** launch an absolute --binary from where it is ([54fe0bd](https://github.com/Antruly/uvp/commit/54fe0bd36222810e2207db67c93d53bf36f574e3))
* **runtime:** launch an absolute --binary from where it is ([5c3d270](https://github.com/Antruly/uvp/commit/5c3d2702a808f8c8a2c9426d85702909d4edb9ce)), closes [#100](https://github.com/Antruly/uvp/issues/100)
* **runtime:** refuse a stop that names neither a run nor all ([caefecb](https://github.com/Antruly/uvp/commit/caefecb417a55da4a9f30d59d54efd3833135480))
* **runtime:** refuse a stop that names neither a run nor all ([6803b52](https://github.com/Antruly/uvp/commit/6803b521161cf30c70040179ec566506dff69b65)), closes [#93](https://github.com/Antruly/uvp/issues/93)
* **scripts:** record the tree when lint fails, so the next dist/ read has evidence ([9b023ad](https://github.com/Antruly/uvp/commit/9b023ad8a8ea27e05d992459634dc02c1ffad61b))
* **templates:** put the built executable at build/&lt;name&gt; for every generator ([40593b9](https://github.com/Antruly/uvp/commit/40593b9e1e0276211b48d5f397e5a59d65ad4237))
* **tests:** a reserved port is handed out once, so a pooled socket cannot outlive its server ([d147dcd](https://github.com/Antruly/uvp/commit/d147dcda91cb3c79f8a96e4f7ac0027b4610d2f8))
* **tests:** deleting a tree a process has just run out of ([03aa382](https://github.com/Antruly/uvp/commit/03aa382477707d919888edb92495c22c87ac9fd3))
* **tests:** one owner for the fixtures a foreign host has to start ([8cfba19](https://github.com/Antruly/uvp/commit/8cfba19e0a2d902a329f0e980cb9b5ca072a63e7))
* **tests:** take test ports from below the ephemeral range ([a81fa80](https://github.com/Antruly/uvp/commit/a81fa805f638d40ac274dab84adf56bca4dd0430))
* **tests:** two build tests a copied Node cannot be handed ([4400c0a](https://github.com/Antruly/uvp/commit/4400c0a94eda4fc5fa71ddf54cb379fb5f0b5a13))
* **tls:** report the certificate a TLS peer presented, and the reason it was refused ([aaf85a2](https://github.com/Antruly/uvp/commit/aaf85a238d196005a34718929fd488d9a1daa130))
* **toolchains:** keep the supervised output tail valid and byte-bounded ([93e6b47](https://github.com/Antruly/uvp/commit/93e6b472fbe9a82994902d22a7204f7182f4a76f))
* **toolchains:** let msbuild follow the installed Visual Studio ([c8deb51](https://github.com/Antruly/uvp/commit/c8deb51d6e0677f905461a21bb0e249d0efaf948))
* **toolchains:** quote a recorded command's arguments, not only its environment ([c750ffe](https://github.com/Antruly/uvp/commit/c750ffecc41125eef1161502a3649ad042765759))
* **toolchains:** quote a recorded command's arguments, not only its environment ([5e472f1](https://github.com/Antruly/uvp/commit/5e472f15189913d4518a96f291c69041882db485)), closes [#20](https://github.com/Antruly/uvp/issues/20)
* **toolchains:** quote a recorded command's arguments, not only its environment ([#28](https://github.com/Antruly/uvp/issues/28)) ([c750ffe](https://github.com/Antruly/uvp/commit/c750ffecc41125eef1161502a3649ad042765759))
* **toolchains:** read an MSVC fatal error as the error it is ([4c6fa88](https://github.com/Antruly/uvp/commit/4c6fa889e3bc0d91873e451ab41e9fb2b1433ab2))
* **toolchains:** read an MSVC fatal error as the error it is ([220a437](https://github.com/Antruly/uvp/commit/220a437e6a437a2880022beb87d680aaa9bc4133)), closes [#99](https://github.com/Antruly/uvp/issues/99)
* **toolchains:** read an MSVC link failure, which names no source location ([933217f](https://github.com/Antruly/uvp/commit/933217f2033d9c3a7555295014c1f9d000cad611))
* **toolchains:** read an MSVC link failure, which names no source location ([b0b1b65](https://github.com/Antruly/uvp/commit/b0b1b6527c80136435d8ace4c6d0cfe6065b54f6)), closes [#142](https://github.com/Antruly/uvp/issues/142)
* **toolchains:** read CMAKE_PREFIX_PATH as a list ([c1f6f78](https://github.com/Antruly/uvp/commit/c1f6f78babe16afa41f6a3698e9dec923b2786bc))
* **toolchains:** reject a launch the host throws for, not only the ones it emits ([#34](https://github.com/Antruly/uvp/issues/34)) ([99e5d44](https://github.com/Antruly/uvp/commit/99e5d4440dc3473a7ac7643df3c99d3f7fffc9ca))
* **toolchains:** report an unread module list as undetermined, not unmet ([bc55806](https://github.com/Antruly/uvp/commit/bc558060865fba34f98f9c8dca5f9796c025ed7f))
* **toolchains:** report an unread module list as undetermined, not unmet ([08ffc65](https://github.com/Antruly/uvp/commit/08ffc65a30f5741a766f8b9706c181731fc6feb3)), closes [#105](https://github.com/Antruly/uvp/issues/105)
* **toolchains:** select the build type with --config for multi-config generators ([dd10696](https://github.com/Antruly/uvp/commit/dd10696fe63442508f509e2410f68c1c5c9192ab))
* **toolchains:** skip an artifact the process cannot read, instead of failing the build ([14923fc](https://github.com/Antruly/uvp/commit/14923fc8de76d0c710db8e4c36cdd232b831531e))
* **toolchains:** skip an artifact this process cannot read, instead of failing the build ([768bf69](https://github.com/Antruly/uvp/commit/768bf698ab5b3cbc4accedba41f97155631a1a04))
* **verify:** a question names its request once ([159b0d0](https://github.com/Antruly/uvp/commit/159b0d0267fc158d94b777c184863cdaa72c3913))
* **verify:** say a failed stop left the service listening ([08efdbe](https://github.com/Antruly/uvp/commit/08efdbefdc76bd873135d3892ae9889b29592826))
* **verify:** say a failed stop left the service listening ([5241d9b](https://github.com/Antruly/uvp/commit/5241d9b340cd2b3ccce8c8b18b32abfebc8984e1)), closes [#138](https://github.com/Antruly/uvp/issues/138)
* **verify:** treat a withdrawn request as a cancellation ([fc74d20](https://github.com/Antruly/uvp/commit/fc74d205fcdb0a4d8d53f7ac6b2cc68731237f91))
* **verify:** treat a withdrawn request as a cancellation ([b2c053e](https://github.com/Antruly/uvp/commit/b2c053e389bc58c438a593083d4d7f3aebc8b012)), closes [#122](https://github.com/Antruly/uvp/issues/122)
* **web:** hand the bytes over with a lossy text, and cut the SOAP envelope on bytes ([dee363a](https://github.com/Antruly/uvp/commit/dee363a68fdf6d0392b5848944a3237d8c21dc63))
* **web:** record the handshake a rejected upgrade observed ([4f2aa0f](https://github.com/Antruly/uvp/commit/4f2aa0f2f9be1ec492ea141b1b9bb92fc932460b))
* **web:** record the handshake a rejected upgrade observed ([aa3b895](https://github.com/Antruly/uvp/commit/aa3b895631cdacd296e6e68c15d55c39eddafa96)), closes [#124](https://github.com/Antruly/uvp/issues/124)
* **web:** report a frame the probe refused instead of treating it as a short read ([0b12871](https://github.com/Antruly/uvp/commit/0b12871d127a7ae97dbe4deee2afad2456a30ed7))
* **web:** report a frame the probe refused instead of treating it as a short read ([719e649](https://github.com/Antruly/uvp/commit/719e649af3de564ad7306c819f1aba831ad47ef7)), closes [#107](https://github.com/Antruly/uvp/issues/107)
* **web:** report text frames the probe may not decode as omitted ([ecceae9](https://github.com/Antruly/uvp/commit/ecceae94f880f0ea0195ce81b2d0b6f24a5e6a50))
* **web:** say when a body decoded as text is not the bytes, and whose cut made it so ([c2288bc](https://github.com/Antruly/uvp/commit/c2288bcde18358aecbdb1023a19e8348f8fda32d))
* **workspace:** give a manifest read a third state, so a broken file is not 'no file' ([4aa45b0](https://github.com/Antruly/uvp/commit/4aa45b01257cb021b65d8f66912628a3aa341430))
* **workspace:** refuse a create whose emptiness check could not run ([49a4909](https://github.com/Antruly/uvp/commit/49a4909cd82336a94f89114941b839b394adaa0b))
* **workspace:** refuse names CMake cannot use as a target ([f6b4233](https://github.com/Antruly/uvp/commit/f6b4233c272cf14ed79662f673d293199cb78399))
* **workspace:** refuse names CMake cannot use as a target ([dc91b78](https://github.com/Antruly/uvp/commit/dc91b78bb50d9c39af7c9b75c024ac32f5a5eb5c)), closes [#87](https://github.com/Antruly/uvp/issues/87)


### Code Refactoring

* **domain:** delete the evidence bundle shape that carried records ([2bdf395](https://github.com/Antruly/uvp/commit/2bdf3953bbe01c5e74b7358576a7db655e0ad548))
* **domain:** delete the evidence bundle shape that carried records ([326a69b](https://github.com/Antruly/uvp/commit/326a69bfcf83997be0cf564bf05f2971c9799466)), closes [#10](https://github.com/Antruly/uvp/issues/10)
* **domain:** delete the evidence bundle shape that carried records ([#29](https://github.com/Antruly/uvp/issues/29)) ([2bdf395](https://github.com/Antruly/uvp/commit/2bdf3953bbe01c5e74b7358576a7db655e0ad548))
* give application a supervision port instead of reaching into toolchains ([01d0a21](https://github.com/Antruly/uvp/commit/01d0a21905d35530811f93c9c9404f6cda4c65ea))
* move build-output reading next to the host facts ([269cc75](https://github.com/Antruly/uvp/commit/269cc75e2104170a8d0cdf51613f61e00832c72d))
* move the process runner and host facts out of the local provider ([71fa575](https://github.com/Antruly/uvp/commit/71fa575cbb8a6ababfc766cf90ae2eb66b5a3e08))


### Documentation

* add the Windows/MSVC installation route ([46dc811](https://github.com/Antruly/uvp/commit/46dc811072e179c0cd1f5fa477431267b7b05e95))
* **contracts:** check the effects table against the contracts ([29a8825](https://github.com/Antruly/uvp/commit/29a8825b820dd3fdafc09103e38248dd3f98b516))
* **contracts:** check the effects table against the contracts ([831177c](https://github.com/Antruly/uvp/commit/831177c465033cb2803351a86fe219784a22ddfd)), closes [#133](https://github.com/Antruly/uvp/issues/133)
* **contributing:** record the agent workflow the owner authorized ([c7cecd1](https://github.com/Antruly/uvp/commit/c7cecd19f2a45e28d133f9f51371f2ee914e14ff))
* **contributing:** record the agent workflow the owner authorized ([de390c1](https://github.com/Antruly/uvp/commit/de390c1999e3c2499652cfbdb22b91eec216d89c)), closes [#45](https://github.com/Antruly/uvp/issues/45)
* correct the libuvcpp build recipe, and check the counts that drifted from it ([2183f7e](https://github.com/Antruly/uvp/commit/2183f7e5fe772274ecfc3af4420bfbbea406cfe8))
* correct the Windows run flag and the pkg-config diagnostic ([897d519](https://github.com/Antruly/uvp/commit/897d51905efaf1c1efd49aa506eca9fe53cebd65))
* decide the two unexplained flakes are bounded and labelled, not chased ([#35](https://github.com/Antruly/uvp/issues/35)) ([3535540](https://github.com/Antruly/uvp/commit/35355406feae35a3d1dbf0dc9bfd29a7fb75b22b)), closes [#13](https://github.com/Antruly/uvp/issues/13) [#14](https://github.com/Antruly/uvp/issues/14)
* **domain:** the bundle nothing ships stops calling itself the deliverable ([175b9a7](https://github.com/Antruly/uvp/commit/175b9a782fcffb79d7de8932e3618b5020e41721))
* **evidence:** the worked example was hand-written, and the bundle holds no detail ([01fd2c4](https://github.com/Antruly/uvp/commit/01fd2c4e71738f2b6f8cdb5c29d4c515ed381b79))
* **governance:** align agent permissions with the development workflow ([536cffa](https://github.com/Antruly/uvp/commit/536cffae9ca27b2e263211b4f12102ef7c75848a))
* keep the Windows environment across the pkg-config shell ([acd774d](https://github.com/Antruly/uvp/commit/acd774d7c97a922f9fb2cded621f4149a7d8c8c2))
* move the native probe into what the README calls verified ([433caac](https://github.com/Antruly/uvp/commit/433caac848e9f92a72589f0d3c9c95e9fdbe5b0e))
* **mutation:** record the first full sweep, and what exit-code grading costs ([7a8b38e](https://github.com/Antruly/uvp/commit/7a8b38ef9656350560cc2e522bbd3b071c55fa5a))
* **mutation:** record the kill basis, and what it does not establish ([e21817b](https://github.com/Antruly/uvp/commit/e21817bec6dd94db7b055b8641961697d6218ad0)), closes [#42](https://github.com/Antruly/uvp/issues/42)
* name the files that actually hold the conformance coverage ([c8095bd](https://github.com/Antruly/uvp/commit/c8095bdfd20acc29ab8cb548028f6f5ce0d7fc99))
* point the README at the Windows section's stable anchor ([cc959e4](https://github.com/Antruly/uvp/commit/cc959e43deb2c4b58df6ba04ba68c0da03411699))
* **readme:** say what the Windows lane checks, not what it parses ([9e9ab82](https://github.com/Antruly/uvp/commit/9e9ab8275ade5bf90b14adc1ac494df1713e1566))
* **readme:** say what the Windows lane now covers ([663b003](https://github.com/Antruly/uvp/commit/663b003d95be69cb4743bb7b20c5735b4068e1c2))
* **readme:** say what the Windows lane now covers ([ff74598](https://github.com/Antruly/uvp/commit/ff74598ae4290529551738c288ce38a837b6ff07)), closes [#169](https://github.com/Antruly/uvp/issues/169)
* record the decisions the four open design issues reached ([#32](https://github.com/Antruly/uvp/issues/32)) ([10ed344](https://github.com/Antruly/uvp/commit/10ed344530feb55bfbd4748f16d6cc148f8c5ad0))
* record the launch the kernel refused, and bound its unexamined half ([#36](https://github.com/Antruly/uvp/issues/36)) ([c540278](https://github.com/Antruly/uvp/commit/c5402784885c4027fa9abb8ea08220a757789787)), closes [#33](https://github.com/Antruly/uvp/issues/33)
* record the two Windows generations in the lane ([b361562](https://github.com/Antruly/uvp/commit/b361562edfb5c2b106b33af1e0eda47e1fa61598))
* record the Windows C++ lane and its first-run findings ([3aef64c](https://github.com/Antruly/uvp/commit/3aef64c1d2702df5a587d57649ac3a22afbd0d70))
* record what the first CI run that reached a test found ([594f1ad](https://github.com/Antruly/uvp/commit/594f1ade75fe5f32d64bf1e28ced8be79c4915bf))
* **release:** correct provenance and qualify the first-run claims ([c1ab17c](https://github.com/Antruly/uvp/commit/c1ab17c291cd97b4f0d6cfb66e50ec84a1b94c88))
* **releasing:** make the hand-run pre-release list the gate it claims to be ([3e0f1a5](https://github.com/Antruly/uvp/commit/3e0f1a5bb83c0b66788b97bf414e30ec6ba09422))
* **roadmap:** 300 standalone runs of the cancellation flake, and not one failure ([fe602d9](https://github.com/Antruly/uvp/commit/fe602d9cbdbc19799b5371743e0ca3057511ab5f))
* **roadmap:** drop the MSVC label from the two skipped link tests ([d8c9207](https://github.com/Antruly/uvp/commit/d8c9207278d1834e9307e809ff9abf7d334b4d7d))
* **roadmap:** four ways the dist/ lint failure is not reached, and the two logs it left ([71f0293](https://github.com/Antruly/uvp/commit/71f02933f8bc6f0ad1d6a86564dced4e746601db))
* **roadmap:** record the action pins and the bot that keeps them current ([b508621](https://github.com/Antruly/uvp/commit/b508621900b22f2194e336bde59fbc4acfd34af3))
* **roadmap:** record the probe's HTTP/3 build gate and the cancellation flake ([c17c4d8](https://github.com/Antruly/uvp/commit/c17c4d89a439756e184f0ed65b1bf622e796dc4d))
* **roadmap:** record the real lane's first run and the assertion third state ([cffb3fe](https://github.com/Antruly/uvp/commit/cffb3fe682f2df3b9b75fdd1eac6ee5b705df8a4))
* **roadmap:** record the reporter check and correct the Ubuntu 26 row ([9d8f404](https://github.com/Antruly/uvp/commit/9d8f404863d3ba928dea6734586ea7dec5d9763d))
* **roadmap:** record what the bot did once the pins landed ([315d494](https://github.com/Antruly/uvp/commit/315d4945d70567cbcc1ca33e8db0c6979f069f41))
* **roadmap:** the dist/ lint row's own evidence says three times, not twice ([86e684b](https://github.com/Antruly/uvp/commit/86e684b97ecaacd83481d97c294fd6475bb8fda4))
* **roadmap:** the Node.js 20 warning names five actions, and all six majors clear it ([ba7a576](https://github.com/Antruly/uvp/commit/ba7a576bb1a65263d2065b21444cc74eeaf273ef))
* **roadmap:** the npm half answered itself, so say what it did ([0dcbd94](https://github.com/Antruly/uvp/commit/0dcbd94ed188f4239d5f289e225d1a54610b1009))
* **roadmap:** the open `results[]` question is `uvp_assert_exchange`'s, not `uvp_verify`'s ([83c7a8a](https://github.com/Antruly/uvp/commit/83c7a8a579e43201b13537660b8b1f681db40664))
* **roadmap:** the six action majors are run, and the warning they were about is gone ([5045b27](https://github.com/Antruly/uvp/commit/5045b2709041860130d71113a920ccb25ff691d0))
* **roadmap:** what the surviving dist/ logs say, and what they do not ([7b28409](https://github.com/Antruly/uvp/commit/7b28409cbcab6c142db5e2c3c58b399d7bcbb4f6))
* say what the status section describes, and check the claim it makes ([8831781](https://github.com/Antruly/uvp/commit/88317812309a908734204706c1c07afbbc289ef0))
* **testing:** quote the variables the step now prints ([520d03f](https://github.com/Antruly/uvp/commit/520d03f925908819385e1625a83ee89d36b7ad6b))
* **testing:** report why the link tests skip, which is the GNU fixture ([fc41ba2](https://github.com/Antruly/uvp/commit/fc41ba2d7f51e28b0e1485c078681555284e551c))
* **testing:** report why the link tests skip, which is the GNU fixture ([c92944e](https://github.com/Antruly/uvp/commit/c92944eacfa0f83bb6c446aaf50eab3031343e9a)), closes [#167](https://github.com/Antruly/uvp/issues/167)
* **testing:** the conformance project has seven files, and two were undescribed ([8102fac](https://github.com/Antruly/uvp/commit/8102facfa31b4e92d520d215555764107ae4489e))
* **toolchains:** correct the fake-cmake comment in the provider test ([2521a3b](https://github.com/Antruly/uvp/commit/2521a3be3e445072abf3bb857765fcb84d45c58a))
* **toolchains:** state the CMAKE_PREFIX_PATH separators correctly ([9038734](https://github.com/Antruly/uvp/commit/9038734da0d072923e821d82b2af6156df9ae41b))
* **windows:** say why the reserved-port test skips, as the other three are said ([8f6225c](https://github.com/Antruly/uvp/commit/8f6225c43f77eba2b68534ae123c7e04b7971f8b))
* **work-plan:** correct [#91](https://github.com/Antruly/uvp/issues/91) status and the [#178](https://github.com/Antruly/uvp/issues/178) claim after review ([3c4d319](https://github.com/Antruly/uvp/commit/3c4d31950d8833e7bea3e461a5b7dad199cab907))
* **work-plan:** record the parallel release lanes and claim gates ([d5a14cb](https://github.com/Antruly/uvp/commit/d5a14cbdfd097a46bd17174fe12d974e0dfbdcbc))
* **work-plan:** record the parallel release lanes and claim gates ([18d0099](https://github.com/Antruly/uvp/commit/18d00991fa05f5a63ef04a3023e446f3a5b15ebf)), closes [#180](https://github.com/Antruly/uvp/issues/180)
* **work-plan:** refresh the snapshot and add the release tasks ([9971f58](https://github.com/Antruly/uvp/commit/9971f5846c0ac227a279e3750d12dee990e97d11))
* **work-plan:** refresh the snapshot and add the release tasks ([8a5da36](https://github.com/Antruly/uvp/commit/8a5da36e18efee3a5970253e56762d5c5978aed4)), closes [#164](https://github.com/Antruly/uvp/issues/164)
* **workflow:** define AI engineer identities and task-taking ([18ca4df](https://github.com/Antruly/uvp/commit/18ca4df8463c6c29238770f3d59f0be6ae939502))
* **workflow:** define AI engineer identities and task-taking ([fa93d43](https://github.com/Antruly/uvp/commit/fa93d4363e792813a3fa6b261e092f4b5d1527c6)), closes [#156](https://github.com/Antruly/uvp/issues/156)
* **workflow:** record agent roles, ownership, and approval gate ([40a983c](https://github.com/Antruly/uvp/commit/40a983c69d81a957c4aff1c6dd518451acaa1e0b))
* **workflow:** record agent roles, ownership, and approval gate ([8ef5acd](https://github.com/Antruly/uvp/commit/8ef5acd50f5071889a29030380f03226dcc1a917)), closes [#136](https://github.com/Antruly/uvp/issues/136)


### Tests

* **application:** pin evidenceHelpers' killable survivors ([9448908](https://github.com/Antruly/uvp/commit/94489084ddc2e79455e76fd8d77e4251f8030b56))
* **application:** pin workspaceManifest's killable survivors ([2a9496c](https://github.com/Antruly/uvp/commit/2a9496c58334c56c2b60413078a237416f790321))
* **application:** pin workspaceManifest's killable survivors ([54e3415](https://github.com/Antruly/uvp/commit/54e3415c6c87fe9e04a61519a82bbc512cb5a55d)), closes [#54](https://github.com/Antruly/uvp/issues/54)
* **application:** read assertions.ts's survivors and pin them ([be471c6](https://github.com/Antruly/uvp/commit/be471c62e8624ea1c7fc35e4003bf2ed60c0f6ea))
* **application:** read assertions.ts's survivors and pin them ([419f1cb](https://github.com/Antruly/uvp/commit/419f1cbc1492d2a3871a3ac3d9121f2cb1b399ef)), closes [#62](https://github.com/Antruly/uvp/issues/62)
* **application:** read bundleDiff.ts's survivors and pin them ([e491ba5](https://github.com/Antruly/uvp/commit/e491ba57f8beb6131cf97db7ca855add8031d925))
* **application:** read ToolchainProvider.ts's survivors and pin them ([cd48dbe](https://github.com/Antruly/uvp/commit/cd48dbee2f27fc15d6167b7d06fcb6b7f6b08191))
* **composition:** print the failure when a withdrawal is reported as an error ([7ad41cb](https://github.com/Antruly/uvp/commit/7ad41cbde69d677c73c88278de0009d6ae55d7e3))
* **composition:** withdraw only after the cancellation test's service has started ([bf08911](https://github.com/Antruly/uvp/commit/bf08911ae6df9a637c66475fc614f6e059121d73))
* **conformance:** name the probe's socket for what it is ([ee33f8b](https://github.com/Antruly/uvp/commit/ee33f8bd47b81bea61524b0f7951a5edf7fdc99b))
* **conformance:** retry the readiness case only when the port was taken ([a567890](https://github.com/Antruly/uvp/commit/a5678909de1852656c0c510dee750767f0cc5497))
* **conformance:** say what the fixtures were doing when a replay failed ([4bfc800](https://github.com/Antruly/uvp/commit/4bfc800297b23c093a6e204279b7762822e5bd86))
* **conformance:** treat only a refused connect as "nothing listens" ([b287427](https://github.com/Antruly/uvp/commit/b2874276b2a65a0305b1b8745e5012d510ad74db))
* **doctor:** skip the symlink-loop probe case on Windows ([25c57ec](https://github.com/Antruly/uvp/commit/25c57ec63db8a44f23bcd5ca4c448e4bb7bf8047))
* **domain:** pin the twelve errors.ts survivors the first sweep named ([a1e82da](https://github.com/Antruly/uvp/commit/a1e82daea91b0d884e387d092c45bfb088f8facd))
* **domain:** pin the twelve errors.ts survivors the first sweep named ([a64075a](https://github.com/Antruly/uvp/commit/a64075a50f690887f801d081c50fef33232a3333)), closes [#31](https://github.com/Antruly/uvp/issues/31) [#49](https://github.com/Antruly/uvp/issues/49)
* **domain:** read evidence.ts's survivors and pin them ([e826060](https://github.com/Antruly/uvp/commit/e826060c2e34c9ff7d775ab274043ac33e6e16b1))
* **domain:** read unknown.ts's survivors and pin them ([63229df](https://github.com/Antruly/uvp/commit/63229dfaa4bdb83070036de7771d55b84da8cdc5))
* **fuzz:** draw the inputs nobody wrote down, and fix what the first run found ([20cafaf](https://github.com/Antruly/uvp/commit/20cafafc6d27eecb6f0cdd8a5ffb9fbcf87120e0))
* hold every provider to one contract, and show each clause can fail ([760c611](https://github.com/Antruly/uvp/commit/760c611a9c398d43fbd8771af90142a50aa85034))
* **local:** read a recorded command in the notation it is written in ([a6fdba8](https://github.com/Antruly/uvp/commit/a6fdba8558f1346b860556ea1d48c6ea2109b74e))
* **mutation:** commit the equivalence comparator and hold it with a golden ([c70d496](https://github.com/Antruly/uvp/commit/c70d496f4ae246cb991c333845b27b2a55fc5331))
* **reporting:** name every skipped test, since the count named none ([d3b5b3f](https://github.com/Antruly/uvp/commit/d3b5b3f0889cbad53e6ee37baf2b069c62698ad0))
* **run:** widen the withdrawal start bound past a loaded runner's start time ([60afce4](https://github.com/Antruly/uvp/commit/60afce49a839c7dec52fe02c18f124b70b075ac2))
* **toolchain:** build the Windows lane with Ninja Release and match MSVC diagnostics ([f911bb2](https://github.com/Antruly/uvp/commit/f911bb20030edbccfde6b6b3b53489e61a381a39))
* **toolchain:** name the built binary the way the host does ([2679aba](https://github.com/Antruly/uvp/commit/2679aba627db60e5824bb45b90636837d7a98733))
* **toolchain:** observe the Visual Studio generator in the Windows lane ([78a43f3](https://github.com/Antruly/uvp/commit/78a43f3d07c4cf030352647dc2d6e2f0b606f8c2))
* **toolchain:** refuse a database path blocked by a file, on every host ([a611862](https://github.com/Antruly/uvp/commit/a6118624de1247cfa3a59a022e3624ec7e05628c))
* **toolchain:** refuse a database path blocked by a file, on every host ([ec8c5c5](https://github.com/Antruly/uvp/commit/ec8c5c583bad7c5f088237fbe10984bc8b5787fa)), closes [#108](https://github.com/Antruly/uvp/issues/108)
* **toolchain:** reset lastIndex and publish the observation time ([7798f3d](https://github.com/Antruly/uvp/commit/7798f3d07c5de80f8db3ee3836b81386dfa1956f))
* **toolchain:** run the Windows lane with Ninja and the default VS generator ([3164585](https://github.com/Antruly/uvp/commit/316458565059a4533d525ea27f26e75859ef97aa))
* **toolchains:** assert the recorded line by its rule, not by this host's path ([92e5530](https://github.com/Antruly/uvp/commit/92e55309b153e3fdc4361a87e8baf0027e7bce01))
* **toolchain:** skip the Windows SQLite refusal case by name ([96d7494](https://github.com/Antruly/uvp/commit/96d7494ce625c7e661ffe97c01fa5ef6bc165c4b))
* **toolchains:** read the compile record in its own notation ([3e342fb](https://github.com/Antruly/uvp/commit/3e342fb7814d3a9b9e5a2e2ce1903285264ff402))
* **toolchain:** wait for the http3-service QUIC notice instead of sampling it ([068f64d](https://github.com/Antruly/uvp/commit/068f64d3c7dd0834a305048df900cd5859417d48))
* **toolchain:** wait for the QUIC notice instead of sampling the tail ([111e6e8](https://github.com/Antruly/uvp/commit/111e6e87492133880ecd8c3bc5bee3dc02cfef24))
* **websocket:** assert the refused frame is in the probe's log ([f7978b3](https://github.com/Antruly/uvp/commit/f7978b311ed694abcea3e701fc2b7d1cc077a806))


### Continuous Integration

* **actions:** pin every third-party Action to a commit SHA ([4fae329](https://github.com/Antruly/uvp/commit/4fae329a07d06357179474162ad927885bdb4979))
* **mutation:** fail the weekly sweep when its score falls below 70 ([9798edb](https://github.com/Antruly/uvp/commit/9798edb0c0bb8765dd9e74c1fe6eb4640ca5a8c3))
* **mutation:** fail the weekly sweep when its score falls below 70 ([617192d](https://github.com/Antruly/uvp/commit/617192d34eaa83f7db7bcb7e353742222470cef9)), closes [#47](https://github.com/Antruly/uvp/issues/47)
* **release:** run release-please on main to open the release PR ([16d73c2](https://github.com/Antruly/uvp/commit/16d73c2f2c2e0905b598edd0d7ca07d048bf39f8))
* **windows:** a lane that runs the source projects on Windows ([5b24080](https://github.com/Antruly/uvp/commit/5b24080fe8c3df9869fc15c5dcd6ff339e00de98))
* **windows:** install a pkg-config executable, not Strawberry's .bat ([eb70619](https://github.com/Antruly/uvp/commit/eb706190606f072344188f3db856ab0fa3f655ff))
* **windows:** put pkg-config on the lane's PATH for every step ([2357cb2](https://github.com/Antruly/uvp/commit/2357cb2d0ee88d8e85bf5b9fae8716d8fb0f6157))
* **windows:** record the image and toolset the MSVC lane exercised ([2493844](https://github.com/Antruly/uvp/commit/24938449591382946303b4d0358359b4e180742e))
* **windows:** record the image and toolset the MSVC lane exercised ([b6dc491](https://github.com/Antruly/uvp/commit/b6dc49111f52c78cebb247f15cfff9c88c229837)), closes [#168](https://github.com/Antruly/uvp/issues/168)
* **windows:** the first lane that runs on Windows, and the runner it could not use ([20de4de](https://github.com/Antruly/uvp/commit/20de4de567f55ff6925549b7a4c658b4af875abf)), closes [#11](https://github.com/Antruly/uvp/issues/11)
* **windows:** the lane's first run, and the 53 tests it cannot run there ([2952511](https://github.com/Antruly/uvp/commit/2952511f33992578092c0c4f8b410976cdf75a2c))
* **windows:** verify the libuvcpp archive digest before unpacking ([cc95ecc](https://github.com/Antruly/uvp/commit/cc95ecc3843887ad3ff267f3c5bdc84b8a91f77f))
