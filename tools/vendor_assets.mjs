// Copies the open-source browser libraries the page uses into vendor/, so the published
// site loads plain static files from its own origin instead of a CDN.
//
// Usage:
//   npm install
//   node tools/vendor_assets.mjs        (or: npm run vendor)
//
// The copies are committed. Bump the versions in package.json, run this again, and
// rebuild the stylesheet with `npm run css`.

import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

/** Each library: the file in node_modules and where the site loads it from. */
const ASSETS = [
  { from: "lucide/dist/umd/lucide.min.js", to: "lucide.min.js", name: "Lucide icons", license: "ISC" },
  { from: "chart.js/dist/chart.umd.js", to: "chart.umd.js", name: "Chart.js", license: "MIT" },
  { from: "fuse.js/dist/fuse.min.js", to: "fuse.min.js", name: "Fuse.js", license: "Apache-2.0" },
  {
    from: "canvas-confetti/dist/confetti.browser.js",
    to: "confetti.browser.js",
    name: "canvas-confetti",
    license: "ISC",
  },
];

const packageJson = JSON.parse(await readFile(join(ROOT, "package.json"), "utf8"));
const versions = { ...packageJson.devDependencies };
const vendorDir = join(ROOT, "vendor");
await mkdir(vendorDir, { recursive: true });

const lines = [
  "# Vendored browser libraries",
  "",
  "The published site loads these files from its own origin, so nothing depends on a CDN",
  "being reachable. Each one is the library's own distribution build, copied unchanged by",
  "`tools/vendor_assets.mjs`.",
  "",
  "| File | Library | Version | License |",
  "| --- | --- | --- | --- |",
];

for (const asset of ASSETS) {
  await copyFile(join(ROOT, "node_modules", asset.from), join(vendorDir, asset.to));
  const packageName = asset.from.split("/")[0];
  const version = versions[packageName] || "?";
  lines.push(`| \`${asset.to}\` | ${asset.name} | ${version} | ${asset.license} |`);
  console.log(`vendor/${asset.to}  ←  node_modules/${asset.from}  (${version})`);
}

lines.push("");
lines.push("Run `npm run vendor` after `npm install` to refresh them.");
await writeFile(join(vendorDir, "README.md"), lines.join("\n"), "utf8");
console.log("wrote vendor/README.md");
