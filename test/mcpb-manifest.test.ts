// Checks the Claude Desktop extension manifest against package.json and the registered tools.

import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { loadOpenApiSpec } from "../src/openapi.js";
import { buildToolCatalog } from "../src/server.js";

const readJson = (file: string) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const pkg = readJson("../package.json");
const manifest = readJson("../mcpb/manifest.json");

describe("mcpb/manifest.json", () => {
  test("version matches package.json", () => {
    expect(manifest.version).toBe(pkg.version);
  });

  test("the API key is a required, sensitive field with no default", () => {
    const apiKey = manifest.user_config.api_key;
    expect(apiKey).toMatchObject({ type: "string", sensitive: true, required: true });
    expect(apiKey).not.toHaveProperty("default");
  });

  test("user settings map to the server's environment variables", () => {
    expect(manifest.server.mcp_config.env).toEqual({
      MAILGUN_API_KEY: "${user_config.api_key}",
      MAILGUN_API_REGION: "${user_config.region}",
      MAILGUN_MCP_TAGS: "${user_config.tags}",
    });
    // Optional fields need defaults: an unset field without one is passed through as the
    // literal "${user_config.x}" text.
    expect(manifest.user_config.region.default).toBe("us");
    expect(manifest.user_config.tags.default).toBe("all");
  });

  test("lists exactly the tools the server registers", () => {
    const spec = loadOpenApiSpec(new URL("../src/openapi.yaml", import.meta.url).pathname);
    const registered = buildToolCatalog(spec, "all").tools.map((tool) => tool.name);
    const listed = manifest.tools.map((tool: { name: string }) => tool.name);
    expect([...listed].sort()).toEqual([...registered].sort());
  });
});
