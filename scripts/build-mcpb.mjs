// Builds the Claude Desktop extension: build/mailgun-<version>.mcpb and build/mailgun.mcpb.
// Stages only runtime files and production dependencies, validates and packs them with the
// official mcpb CLI, then unpacks the bundle and runs test/mcpb-bundle.test.ts against it.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MCPB_CLI = "@anthropic-ai/mcpb@2.1.2";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "build");
const STAGE = path.join(OUT, "mcpb");
const UNPACKED = path.join(OUT, "mcpb-unpacked");

function run(command, args, options = {}) {
  console.log(`> ${command} ${args.join(" ")}`);
  execFileSync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
    ...options,
  });
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const pkg = readJson(path.join(ROOT, "package.json"));
const manifest = readJson(path.join(ROOT, "mcpb", "manifest.json"));

if (manifest.version !== pkg.version) {
  console.error(
    `mcpb/manifest.json version ${manifest.version} differs from package.json ${pkg.version}.`,
  );
  process.exit(1);
}

for (const dir of [STAGE, UNPACKED]) fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(STAGE, { recursive: true });

// Compile into the stage, so stale files in dist/ can't end up in the bundle.
run("npx", [
  "tsc",
  "--outDir",
  path.join(STAGE, "dist"),
  "--declaration",
  "false",
  "--sourceMap",
  "false",
]);
fs.copyFileSync(path.join(ROOT, "src", "openapi.yaml"), path.join(STAGE, "dist", "openapi.yaml"));

for (const file of ["mcpb/manifest.json", "mcpb/icon.png", "LICENSE"]) {
  fs.copyFileSync(path.join(ROOT, file), path.join(STAGE, path.basename(file)));
}

// Install production dependencies from the lockfile, then replace package.json with a
// minimal one: the server needs "type": "module", and nothing else from the dev manifest.
fs.copyFileSync(path.join(ROOT, "package.json"), path.join(STAGE, "package.json"));
fs.copyFileSync(path.join(ROOT, "package-lock.json"), path.join(STAGE, "package-lock.json"));
run("npm", ["ci", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"], { cwd: STAGE });
fs.rmSync(path.join(STAGE, "package-lock.json"));
const runtimePkg = {
  name: pkg.name,
  version: pkg.version,
  description: pkg.description,
  license: pkg.license,
  type: pkg.type,
  main: pkg.main,
  dependencies: pkg.dependencies,
};
fs.writeFileSync(path.join(STAGE, "package.json"), `${JSON.stringify(runtimePkg, null, 2)}\n`);

const versioned = path.join(OUT, `mailgun-${pkg.version}.mcpb`);
const latest = path.join(OUT, "mailgun.mcpb");
run("npx", ["-y", MCPB_CLI, "validate", path.join(STAGE, "manifest.json")]);
run("npx", ["-y", MCPB_CLI, "pack", STAGE, versioned]);
fs.copyFileSync(versioned, latest);

// Check what was actually packed, not the stage.
run("npx", ["-y", MCPB_CLI, "unpack", versioned, UNPACKED]);
run("npx", ["vitest", "run", "test/mcpb-bundle.test.ts"], {
  env: { ...process.env, MCPB_UNPACKED_DIR: UNPACKED },
});

console.log(`Built ${path.relative(ROOT, versioned)} and ${path.relative(ROOT, latest)}`);
