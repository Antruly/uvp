import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  TEMPLATE_PACKAGE_CATEGORIES,
  TEMPLATE_PACKAGE_FRAMEWORKS,
  parseTemplatePackageVersion,
  type TemplatePackageCategory,
  type TemplatePackageFramework,
} from "../domain/templatePackage.js";
import { packTemplatePackage } from "./templatePack.js";

/**
 * Scaffold a `uvp.template/1` package directory.
 *
 * The starter is deliberately small: a valid manifest, README, licence, and a
 * C++ hello route that uses the package placeholders. `packTemplatePackage`
 * fills `files[]` after the source is written and validates the manifest with
 * the same reader as `uvp template validate`.
 */

export interface ScaffoldTemplateOptions {
  readonly id: string;
  readonly version: string;
  readonly name?: string;
  readonly description?: string;
  readonly category?: string;
  readonly framework?: string;
  readonly license?: string;
  readonly author: string;
  readonly source?: string;
  readonly revision?: string;
  readonly force?: boolean;
}

export interface ScaffoldTemplateResult {
  readonly directory: string;
  readonly id: string;
  readonly version: string;
  readonly files: number;
  readonly written: readonly string[];
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

const starterMain = `
#include <webapp/uvcpp_web_app.h>
#include <webapp/uvcpp_web_request.h>
#include <webapp/uvcpp_web_response.h>
#include <iostream>
#include <string>

using namespace uvcpp;

int main() {
  uvcpp_web_app app;
  app.set_port({{project.port}});
  app.get("/hello", [](uvcpp_web_request&, uvcpp_web_response& resp, uvcpp_web_next) {
    resp.status(200).json_str(R"({"message":"Hello from {{project.name}}"})");
    resp.end();
  });
  const int rc = app.start();
  if (rc != 0) {
    std::cerr << "failed to start: libuv error " << rc << "\\n";
    return 1;
  }
  std::cout << "listening on " << app.bound_port() << "\\n" << std::flush;
  app.join();
  return 0;
}
`;

const starterCmake = `cmake_minimum_required(VERSION 3.20)
project({{project.name}} LANGUAGES CXX)
set(CMAKE_CXX_STANDARD 14)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(uvcpp 1.7.0 CONFIG QUIET)
if(uvcpp_FOUND)
  set(UVP_UVCPP_TARGET uvcpp::uvcpp)
else()
  find_package(PkgConfig REQUIRED)
  pkg_check_modules(UVCPP REQUIRED IMPORTED_TARGET "uvcpp>=1.7.0")
  set(UVP_UVCPP_TARGET PkgConfig::UVCPP)
endif()

add_executable({{project.name}} src/main.cpp)
set_target_properties({{project.name}} PROPERTIES
  RUNTIME_OUTPUT_DIRECTORY "\${CMAKE_BINARY_DIR}")
target_link_libraries({{project.name}} PRIVATE \${UVP_UVCPP_TARGET})
`;

const licenseText = (spdx: string, author: string, year: string): string => {
  if (spdx.toUpperCase() === "MIT") {
    return `MIT License

Copyright (c) ${year} ${author}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
  }
  return `SPDX-License-Identifier: ${spdx}

Replace this file with the full licence text for ${spdx}.
`;
};

export const scaffoldTemplatePackage = async (
  directory: string,
  options: ScaffoldTemplateOptions,
): Promise<ScaffoldTemplateResult> => {
  const root = path.resolve(directory);
  if (!SLUG.test(options.id) || options.id.length > 64) {
    throw new Error(`--id "${options.id}" must be a lowercase slug such as acme-dashboard`);
  }
  if (parseTemplatePackageVersion(options.version) === undefined) {
    throw new Error(`--version "${options.version}" must be SemVer 2.0.0 such as 1.0.0`);
  }
  if (options.author.trim() === "") throw new Error("--author must not be empty");
  const category = options.category ?? "backend";
  if (!(TEMPLATE_PACKAGE_CATEGORIES as readonly string[]).includes(category)) {
    throw new Error(`--category must be one of ${TEMPLATE_PACKAGE_CATEGORIES.join(", ")}`);
  }
  if (
    options.framework !== undefined &&
    !(TEMPLATE_PACKAGE_FRAMEWORKS as readonly string[]).includes(options.framework)
  ) {
    throw new Error(`--framework must be one of ${TEMPLATE_PACKAGE_FRAMEWORKS.join(", ")}`);
  }
  const license = options.license ?? "MIT";
  const name = options.name ?? options.id;
  const existing = await readdir(root).catch(() => []);
  if (existing.length > 0 && options.force !== true) {
    throw new Error(`${root} is not empty; pass --force to write into it`);
  }
  await mkdir(path.join(root, "files", "src"), { recursive: true });
  const createdAt = new Date().toISOString();
  const manifest = {
    schema: "uvp.template/1",
    id: options.id,
    version: options.version,
    name,
    ...(options.description === undefined ? {} : { description: options.description }),
    category: category as TemplatePackageCategory,
    ...(options.framework === undefined
      ? {}
      : { framework: options.framework as TemplatePackageFramework }),
    tags: [],
    requires: { uvp: ">=0.10.0", libuvcpp: ">=1.7.0" },
    variables: {
      name: { type: "slug", required: true, default: options.id },
      port: { type: "port", default: 8080 },
    },
    files: [],
    license: { spdx: license, file: "LICENSE" },
    provenance: {
      author: options.author,
      createdAt,
      ...(options.source === undefined ? {} : { source: options.source }),
      ...(options.revision === undefined ? {} : { revision: options.revision }),
    },
  };
  const written: string[] = [];
  const write = async (relative: string, content: string): Promise<void> => {
    const target = path.join(root, ...relative.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content, "utf8");
    written.push(relative);
  };
  await write("template.json", `${JSON.stringify(manifest, null, 2)}\n`);
  await write(
    "README.md",
    `# ${name}\n\n${options.description ?? "A uvp template package."}\n\n` +
      `Install and render with:\n\n\`\`\`bash\nuvp template validate .\nuvp template import .\n` +
      `uvp init ../${options.id}-workspace --name my-service --template-package ${options.id}@${options.version}\n\`\`\`\n`,
  );
  await write("LICENSE", licenseText(license, options.author, createdAt.slice(0, 4)));
  await write("files/CMakeLists.txt", starterCmake);
  await write("files/src/main.cpp", starterMain);
  await write("files/.gitignore", "build/\n");
  const packed = await packTemplatePackage(root);
  if (packed.problems.length > 0) {
    throw new Error(`scaffold failed validation:\n${packed.problems.join("\n")}`);
  }
  return {
    directory: root,
    id: options.id,
    version: options.version,
    files: packed.files.length,
    written: [...written, "template.json (packed)"],
  };
};
