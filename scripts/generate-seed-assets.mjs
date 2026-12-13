#!/usr/bin/env node
/**
 * Generates apps/web/src/features/admin/stroke/seed-assets.ts from the
 * packages/stroke-data seed JSON files so the admin seed picker can import
 * asset geometry statically (no runtime filesystem access in the browser).
 *
 * Run from the repo root: node scripts/generate-seed-assets.mjs
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "apps/web/src/features/admin/stroke");
const outFile = join(outDir, "seed-assets.ts");

const targets = [
  { lang: "ja", dir: join(root, "packages/stroke-data/seed/ja") },
  { lang: "zh", dir: join(root, "packages/stroke-data/seed/zh") },
];

const lines = [];
const entries = [];

for (const target of targets) {
  const index = JSON.parse(readFileSync(join(target.dir, "index.json"), "utf8"));
  for (const character of index.characters) {
    const abs = join(target.dir, character.path);
    if (!existsSync(abs)) {
      console.error(`missing seed asset: ${abs}`);
      continue;
    }
    const rel = relative(outDir, abs).split(sep).join("/");
    const ident = `asset_${target.lang}_${character.path}`.replace(
      /[^a-zA-Z0-9_]/g,
      "_"
    );
    lines.push(`import ${ident} from "${rel}";`);
    entries.push(`  "${target.lang}:${character.path}": ${ident},`);
  }
}

const header = `/**
 * Static imports of packages/stroke-data seed assets (PRD 21.3 seed selection).
 *
 * GENERATED FILE - regenerate with: node scripts/generate-seed-assets.mjs
 * Keyed by "<language>:<index.path>" so the picker can resolve geometry
 * without runtime filesystem access.
 */
`;

const body = [
  header,
  ...lines,
  "",
  "export const SEED_ASSETS: Record<string, unknown> = {",
  ...entries,
  "};",
  "",
].join("\n");

if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, body);
console.log(`wrote ${entries.length} seed asset imports -> ${outFile}`);
