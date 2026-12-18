// Checks an unpacked Claude Desktop extension bundle. `npm run build:mcpb` runs this with
// MCPB_UNPACKED_DIR set; `npm test` skips it.

import { describe, test, expect } from "vitest";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";

const DIR = process.env.MCPB_UNPACKED_DIR;
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

function listFiles(dir: string, prefix = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listFiles(path.join(dir, entry.name), rel) : [rel];
  });
}

const FORBIDDEN = [
  /(^|\/)\.env/,
  /(^|\/)\.npmrc$/,
  /\.(pem|key|p12|pfx)$/,
  /(^|\/)id_(rsa|ed25519)/,
  /^(src|test|scripts|coverage|skills|build|\.github|\.husky|\.claude)\//,
  /(^|\/)tsconfig[^/]*\.json$/,
  /^[^/]+\.(ts|md)$/,
  /^dist\/.*\.(ts|map)$/,
  /\.mcpb$/,
];

// Mailgun private API keys: legacy "key-<32 hex>" and "<32 hex>-<8 hex>-<8 hex>".
const API_KEY_PATTERN = /key-[0-9a-f]{32}|\b[0-9a-f]{32}-[0-9a-f]{8}-[0-9a-f]{8}\b/;

describe.skipIf(!DIR)("mcpb bundle", () => {
  const dir = DIR as string;
  const files = DIR ? listFiles(dir) : [];

  test("manifest version matches package.json", () => {
    const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8"));
    expect(manifest.version).toBe(pkg.version);
  });

  test("contains only runtime files at the top level", () => {
    const top = new Set(files.map((file) => file.split("/")[0]));
    expect([...top].sort()).toEqual(
      ["LICENSE", "dist", "icon.png", "manifest.json", "node_modules", "package.json"].sort(),
    );
    expect(existsSync(path.join(dir, "dist", "mailgun-mcp.js"))).toBe(true);
    expect(existsSync(path.join(dir, "dist", "openapi.yaml"))).toBe(true);
  });

  test("contains no secrets or dev files", () => {
    expect(files.filter((file) => FORBIDDEN.some((pattern) => pattern.test(file)))).toEqual([]);
  });

  test("contains no devDependencies", () => {
    const present = Object.keys(pkg.devDependencies).filter((name) =>
      existsSync(path.join(dir, "node_modules", name)),
    );
    expect(present).toEqual([]);
  });

  test("contains no API key outside node_modules", () => {
    const own = files.filter((file) => !file.startsWith("node_modules/") && file !== "icon.png");
    const leaks = own.filter((file) => {
      const text = readFileSync(path.join(dir, file), "utf8");
      const envKey = process.env.MAILGUN_API_KEY;
      // openapi.yaml is the public API reference, whose examples use sample keys.
      const sample = file === "dist/openapi.yaml";
      return (!sample && API_KEY_PATTERN.test(text)) || (!!envKey && text.includes(envKey));
    });
    expect(leaks).toEqual([]);
  });
});
