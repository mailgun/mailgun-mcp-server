// Keeps the README's "Tools that change your account" table in sync with the tools
// registered with readOnlyHint: false.

import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { loadOpenApiSpec } from "../src/openapi.js";
import { buildToolCatalog } from "../src/server.js";

const README = readFileSync(new URL("../README.md", import.meta.url), "utf8");

function documentedWriteTools(): string[] {
  const section = README.split("### Tools that change your account")[1]?.split("\n## ")[0] ?? "";
  return [...section.matchAll(/^\| `([^`]+)` /gm)].map((m) => m[1]).sort();
}

describe("README", () => {
  test("lists every tool that changes the account, and no others", () => {
    const spec = loadOpenApiSpec(new URL("../src/openapi.yaml", import.meta.url).pathname);
    const writeTools = buildToolCatalog(spec, "all")
      .tools.filter((tool) => !tool.readOnly)
      .map((tool) => tool.name)
      .sort();
    expect(writeTools.length).toBeGreaterThan(0);
    expect(documentedWriteTools()).toEqual(writeTools);
  });
});
