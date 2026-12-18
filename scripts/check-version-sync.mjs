import fs from "node:fs";

const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const serverJson = JSON.parse(fs.readFileSync("server.json", "utf8"));
const versionTs = fs.readFileSync("src/version.ts", "utf8");
const mcpbManifest = JSON.parse(fs.readFileSync("mcpb/manifest.json", "utf8"));

const packageName = packageJson.name;
const packageVersion = packageJson.version;
const serverVersion = serverJson.version;
const packageEntryVersion = serverJson.packages?.[0]?.version;
const versionTsName = versionTs.match(/export const PACKAGE_NAME = "([^"]+)";/)?.[1];
const versionTsVersion = versionTs.match(/export const PACKAGE_VERSION = "([^"]+)";/)?.[1];
const mcpbVersion = mcpbManifest.version;

if (
  !packageName ||
  !packageVersion ||
  !serverVersion ||
  !packageEntryVersion ||
  !versionTsName ||
  !versionTsVersion ||
  !mcpbVersion
) {
  console.error(
    "Missing required version fields in package.json, server.json, src/version.ts, or mcpb/manifest.json.",
  );
  process.exit(1);
}

if (
  packageName !== versionTsName ||
  packageVersion !== serverVersion ||
  serverVersion !== packageEntryVersion ||
  packageVersion !== versionTsVersion ||
  packageVersion !== mcpbVersion
) {
  console.error("Version mismatch detected:");
  console.error(`- package.json name: ${packageName}`);
  console.error(`- package.json version: ${packageVersion}`);
  console.error(`- server.json version: ${serverVersion}`);
  console.error(`- server.json packages[0].version: ${packageEntryVersion}`);
  console.error(`- src/version.ts PACKAGE_NAME: ${versionTsName}`);
  console.error(`- src/version.ts PACKAGE_VERSION: ${versionTsVersion}`);
  console.error(`- mcpb/manifest.json version: ${mcpbVersion}`);
  process.exit(1);
}

console.log(`Versions in sync: ${packageName}/${packageVersion}`);
