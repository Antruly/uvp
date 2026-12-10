/* uvp site language: Chinese browsers get Chinese by default; the toggle
   overrides the preference and remembers it. */
(() => {
  const TEXT = {
    "Skip to content": "跳到主要内容",
    "libuvcpp services, verified": "libuvcpp 服务，已验证",
    "Why uvp": "为什么用 uvp",
    Workflow: "工作流",
    Capabilities: "能力",
    Templates: "模板",
    Docs: "文档",
    "Quick start": "快速开始",
    "uvp · AI-native toolchain · MIT": "uvp · AI 原生工具链 · MIT",
    "Describe a service.": "描述一个服务。",
    "Get C++ that proves it.": "得到能自证其运行的 C++。",
    "One CLI and one MCP server that turn a request into a real libuvcpp project: generate, build, run, exercise, and report the evidence. No uvp runtime in the generated code — just CMake and libuvcpp.":
      "一个 CLI 和一个 MCP 服务，把一句需求变成真实的 libuvcpp 工程：生成、构建、运行、发起请求，并给出证据。生成的代码没有 uvp 运行时，只有 CMake 和 libuvcpp。",
    "Install uvp": "安装 uvp",
    "View on GitHub": "在 GitHub 查看",
    "MCP tool contracts": "MCP 工具契约",
    "built-in templates": "内置模板",
    "evidence model": "证据模型",
    "observed, not inferred": "观察所得，而非推断",
    "tool contracts": "个工具契约",
    "one CLI + one MCP": "一个 CLI + 一个 MCP",
    "rest · ws · soap · h3": "REST · WS · SOAP · H3",
    "real sockets, real assertions": "真实 socket，真实断言",
    "plus WebSocket": "外加 WebSocket",
    "open source": "开源",
    "generated code is yours": "生成的代码属于你",
    "A service is not verified because the build passed.": "构建通过，不代表服务已经验证。",
    "uvp separates what it observed from what it derived and from what it could not establish. That rule shapes every tool and every report.":
      "uvp 把观察到的、推导出的、以及无法确认的内容分开表达。每个工具、每份报告都遵循这条规则。",
    "Evidence, not assertions": "证据，而不是断言",
    "Readiness is a real probe, not a sleep. A request is a socket exchange, not a mock. Anything skipped is reported as unknown with a reason.":
      "可用性来自真实探针，而不是 sleep；请求是真实 socket 交换，而不是 mock。没有覆盖到的部分会带着原因标为未知。",
    "One contract, two surfaces": "一套契约，两个入口",
    "The same 23 tool contracts back the CLI and the MCP server. An agent and a shell script get identical behaviour and identical evidence.":
      "同一个 23 个工具契约同时支撑 CLI 和 MCP。Agent 和 shell 脚本得到完全一致的行为与证据。",
    "The code is yours": "代码属于你",
    "uvp writes an ordinary CMake project that links libuvcpp. There is no uvp runtime library and nothing to install beside your binary.":
      "uvp 写出普通的 CMake 工程并链接 libuvcpp。没有 uvp 运行时库，也不需要在二进制旁边再装什么。",
    "Built on libuvcpp": "构建在 libuvcpp 之上",
    "Every generated service uses the same event loop, TCP/UDP, TLS, HTTP, WebSocket and WebApp stack as":
      "每个生成的服务都使用与",
    "The loop": "闭环",
    "Describe. Generate. Prove.": "描述。生成。证明。",
    "Each stage produces something you can inspect — not a green checkmark with no evidence behind it.":
      "每个阶段都产出可检查的东西，而不是一个没有证据支撑的绿勾。",
    Describe: "描述",
    "Name a template, port and transport modules. uvp checks them against the libuvcpp build you actually have.":
      "指定模板、端口和传输模块。uvp 会拿它们对照你实际安装的 libuvcpp 构建。",
    Generate: "生成",
    "A complete CMake project with guarded feature blocks. Missing modules name the exact switch instead of cascading errors.":
      "一个完整的 CMake 工程，特性块带条件保护。缺少的模块会直接指出对应的开关，而不是制造一连串报错。",
    "Build & run": "构建并运行",
    "CMake output becomes structured, phase-tagged diagnostics. The service is ready only when a probe answers.":
      "CMake 输出会变成带阶段标记的结构化诊断；只有探针应答，服务才算 ready。",
    "Exercise & report": "请求并报告",
    "Real requests, assertions against real responses, and a bundle whose status distinguishes verified, partial and unknown.":
      "真实请求、对真实响应的断言，以及一份区分 verified / partial / unknown 的结果包。",
    "Enough surface to finish the job.": "足够完成工作的能力面。",
    "Everything is a tool with a contract; the CLI and the agent use the same ones.":
      "每个能力都是一个有契约的工具；CLI 和 Agent 使用同一套。",
    Scaffold: "脚手架",
    "Seven templates, feature flags mapped to real libuvcpp CMake switches.":
      "七个模板，特性开关映射到真实的 libuvcpp CMake 选项。",
    "CMake diagnostics, readiness probes and supervised service lifecycle.":
      "CMake 诊断、就绪探针，以及受监管的服务生命周期。",
    Exercise: "发请求",
    "HTTP/1.1, HTTP/2, HTTP/3, WebSocket and SOAP over real sockets.":
      "通过真实 socket 发 HTTP/1.1、HTTP/2、HTTP/3、WebSocket 和 SOAP 请求。",
    Measure: "测量",
    "Throughput, latency percentiles and repeated load against the running service.":
      "对运行中的服务测量吞吐、延迟分位数和重复负载。",
    Capture: "录制",
    "Record exchanges, replay them later and evaluate assertions offline.":
      "录制交换，稍后重放，并可离线执行断言。",
    Verify: "验证",
    "One supervised pass with a bundle that states exactly what was and was not established.":
      "一次受监管的完整流程，结果包明确说明哪些被确认、哪些没有。",
    "Start from a real shape.": "从真实的项目形态开始。",
    "Seven built-in templates cover the common service surfaces. The official registry extends them with immutable, digest-verified":
      "七个内置模板覆盖常见服务形态；官方注册表用不可变、摘要校验的",
    "packages.": "包扩展它们。",
    "Evidence bundle": "证据包",
    "succeeded, with compiler and flags": "构建成功，含编译器和参数",
    "ready after probe response": "探针应答后进入 ready",
    "status, headers and body assertions": "状态、响应头和 body 断言",
    "unknown, with explicit reasons": "未知，并给出明确原因",
    "observed, derived, unknown — never “complete” by default":
      "观察 · 推导 · 未知——默认绝不宣称 complete",
    "Quick start": "快速开始",
    "From install to verified.": "从安装到可验证。",
    "Requirements: Node.js 22.19+, 24.11+ or 26+ and one C++14 compiler. uvp installs libuvcpp and CMake for you.":
      "要求：Node.js 22.19+、24.11+ 或 26+，以及一个 C++14 编译器；libuvcpp 和 CMake 由 uvp 安装。",
    Terminal: "终端",
    Copy: "复制",
    "One command, then": "一条命令，然后",
    "proposes a matching libuvcpp and CMake.": "会给出匹配的 libuvcpp 和 CMake。",
    "Build, run, probe and assert in one supervised pass; inspect the bundle.":
      "一次受监管的流程完成构建、运行、探测和断言；然后检查结果包。",
    "Installation guide": "安装指南",
    "No new runtime. Just the stack you already trust.": "没有新运行时，只有你信任的栈。",
    "uvp is the control plane. Generated services link": "uvp 是控制面；生成的服务直接链接",
    "directly: one event loop for TCP/UDP, TLS, HTTP/2, HTTP/3, WebSocket, WebApp and data access. The generated project builds with cmake and nothing else.":
      "：一个事件循环覆盖 TCP/UDP、TLS、HTTP/2、HTTP/3、WebSocket、WebApp 和数据访问。生成的工程只需要 cmake 就能构建。",
    "Explore libuvcpp": "探索 libuvcpp",
    "Dependency direction": "依赖方向",
    "one way": "单向",
    "CLI + MCP · TypeScript control plane": "CLI + MCP · TypeScript 控制面",
    "generated service · your source tree": "生成的服务 · 你的源码树",
    "event loop, networking, web stack": "事件循环、网络、Web 栈",
    "the only core native dependency": "唯一的核心原生依赖",
    "no uvp runtime in the generated binary": "生成的二进制里没有 uvp 运行时",
    "Open source · MIT": "开源 · MIT",
    "Build the service.": "构建服务。",
    "Keep the evidence.": "留下证据。",
    "uvp is developed in the open. Read the contracts, run the templates, report a bug, or bring a template to the registry.":
      "uvp 在公开环境中开发。阅读契约、运行模板、报告问题，或者给注册表带来一个模板。",
    "Star uvp": "给 uvp 点 star",
    "Report an issue": "报告问题",
    Contribute: "参与贡献",
    Read: "阅读",
    "installation, CLI, MCP contracts and the evidence model": "安装、CLI、MCP 契约与证据模型",
    Extend: "扩展",
    "publish an immutable template package": "发布不可变的模板包",
    "AI-native tooling for libuvcpp services.": "libuvcpp 服务的 AI 原生工具链。",
    "Built for libuvcpp services.": "为 libuvcpp 服务而构建。",
    Releases: "发布",
    License: "许可证",
    "01 · Install": "01 · 安装",
    "02 · Scaffold": "02 · 脚手架",
    "03 · Verify": "03 · 验证",
  };

  const HTML = {
    "hero.title": {
      en: 'Describe a service.<br><span class="gradient-text">Get C++ that proves it.</span>',
      zh: '描述一个服务。<br><span class="gradient-text">得到能自证的<br>C++。</span>',
    },
    "community.title": {
      en: 'Build the service.<br><span class="gradient-text">Keep the evidence.</span>',
      zh: '构建服务。<br><span class="gradient-text">留下证据。</span>',
    },
    "hero.lead": {
      en: "One CLI and one MCP server that turn a request into a real libuvcpp project: generate, build, run, exercise, and report the evidence. No uvp runtime in the generated code — just CMake and libuvcpp.",
      zh: "一个 CLI 和一个 MCP，把一句需求变成真实的 libuvcpp 工程：生成、构建、运行、发请求，并给出证据。生成的代码没有 uvp 运行时，只有 CMake 和 libuvcpp。",
    },
  };

  const normalize = (value) => (value || "").trim();
  const applyText = (root, lang) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const parent = node.parentElement;
      if (!parent || parent.closest("pre, code, script, style, [data-i18n-html]")) return;
      if (typeof node.__uvpOriginal !== "string") node.__uvpOriginal = node.nodeValue;
      const original = node.__uvpOriginal;
      const key = normalize(original);
      if (!key || !TEXT[key]) return;
      const leading = original.match(/^\s*/)[0];
      const trailing = original.match(/\s*$/)[0];
      node.nodeValue = `${leading}${lang === "zh" ? TEXT[key] : key}${trailing}`;
    });
  };

  const apply = (lang) => {
    const next = lang === "zh" ? "zh" : "en";
    document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
    document.documentElement.dataset.lang = next;
    document.querySelectorAll("[data-i18n-html]").forEach((element) => {
      const entry = HTML[element.dataset.i18nHtml];
      if (!entry) return;
      if (!element.dataset.enHtml) element.dataset.enHtml = element.innerHTML;
      element.innerHTML = next === "zh" ? entry.zh : element.dataset.enHtml;
    });
    applyText(document.body, next);
    document.title =
      next === "zh"
        ? "uvp — 构建、运行并验证 libuvcpp 服务"
        : "uvp — Build, run, and verify libuvcpp services";
    const toggle = document.querySelector("#lang-toggle");
    if (toggle) {
      toggle.textContent = next === "zh" ? "EN" : "中文";
      toggle.setAttribute("aria-label", next === "zh" ? "Switch to English" : "切换到中文");
      toggle.setAttribute("lang", next === "zh" ? "en" : "zh-CN");
    }
  };

  const saved = (() => {
    try {
      return localStorage.getItem("uvp-lang");
    } catch (_) {
      return null;
    }
  })();
  const browserLanguage = (navigator.languages?.[0] || navigator.language || "en").toLowerCase();
  const queryLanguage = new URLSearchParams(window.location.search).get("lang");
  const initial =
    queryLanguage === "zh" || queryLanguage === "en"
      ? queryLanguage
      : saved === "zh" || saved === "en"
        ? saved
        : browserLanguage.startsWith("zh")
          ? "zh"
          : "en";

  apply(initial);
  document.querySelector("#lang-toggle")?.addEventListener("click", () => {
    const next = document.documentElement.dataset.lang === "zh" ? "en" : "zh";
    try {
      localStorage.setItem("uvp-lang", next);
    } catch (_) {
      /* private mode */
    }
    apply(next);
  });
})();
