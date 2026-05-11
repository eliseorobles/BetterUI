// Extract editable JSX/CSS assets from a prototype HTML file.
//
// Usage:
//   node scripts/extract-bundle.mjs --proto=./MY-PROTO.html [--out=./.better-ui/extracted]
//
// Supported patterns (auto-detected):
//   - inline-manifest: <script type="__bundler/manifest"> + <script type="__bundler/template">
//   - external-scripts: <script type="text/babel" src="..."> with sibling .jsx files
//
// On unknown patterns, prints a diagnostic and exits non-zero.

import { mkdir, writeFile, readFile, copyFile } from "node:fs/promises";
import path from "node:path";
import { exit, cwd } from "node:process";

import { log } from "./lib/log.mjs";
import {
  detectBundle,
  parseInlineManifest,
  decodeManifestEntry,
  sniffAssetName,
  extractStyleBlocks,
  PATTERN,
} from "./lib/detect-bundle.mjs";

const args = parseArgs(process.argv.slice(2));
const projectRoot = cwd();
const protoPath = args.proto ? path.resolve(projectRoot, args.proto) : null;
const outDir = path.resolve(projectRoot, args.out || ".better-ui/extracted");

if (!protoPath) {
  log.err("Missing --proto=<path/to/prototype.html>");
  exit(2);
}

async function main() {
  const detected = await detectBundle(protoPath);
  log.info(`Detected pattern: ${detected.pattern}`);
  await mkdir(outDir, { recursive: true });

  if (detected.pattern === PATTERN.INLINE_MANIFEST) {
    await extractInline(detected);
  } else if (detected.pattern === PATTERN.EXTERNAL_SCRIPTS) {
    await extractExternal(detected);
  } else {
    log.warn("Unknown bundle pattern.");
    log.info("The prototype does not match the inline-manifest or external-scripts patterns.");
    log.info("Manual adaptation needed. Inspect the HTML and copy any .jsx files into:");
    log.info(`  ${outDir}/`);
    log.info("Then run /better-ui:configure to draft a config.");
    // Write a stub so downstream tools know detection ran.
    await writeFile(path.join(outDir, "_pattern.json"), JSON.stringify({ pattern: "unknown", protoPath }, null, 2));
    exit(0);
  }

  // Always extract <style> blocks (theme tokens live here in many prototypes).
  const styles = extractStyleBlocks(detected.html);
  if (styles.length) {
    await writeFile(path.join(outDir, "_styles.css"), styles.join("\n\n/* --- next <style> --- */\n\n"));
    log.ok(`Extracted ${styles.length} <style> block(s) → _styles.css`);
  }
}

async function extractInline(detected) {
  const { manifest, template } = parseInlineManifest(detected.html);
  const summary = [];
  for (const [id, entry] of Object.entries(manifest)) {
    const bytes = decodeManifestEntry(entry);
    const isText = /^(text|application)\/(javascript|jsx|json|css|html|plain)/.test(entry.mime || "");
    const text = isText ? bytes.toString("utf8") : null;
    const name = sniffAssetName(id, entry.mime, text);
    const filePath = path.join(outDir, name);
    await writeFile(filePath, bytes);
    summary.push({ id, name, mime: entry.mime, bytes: bytes.length });
  }

  await writeFile(
    path.join(outDir, "_template.html"),
    typeof template === "string" ? template : JSON.stringify(template)
  );
  await writeFile(
    path.join(outDir, "_pattern.json"),
    JSON.stringify({ pattern: PATTERN.INLINE_MANIFEST, protoPath }, null, 2)
  );
  await writeFile(path.join(outDir, "_manifest.json"), JSON.stringify(summary, null, 2));
  log.ok(`Extracted ${summary.length} asset(s) → ${path.relative(projectRoot, outDir)}/`);
  log.table(summary.map((s) => ({ name: s.name, mime: s.mime, bytes: s.bytes })));
}

async function extractExternal(detected) {
  const summary = [];
  for (const ref of detected.babelRefs) {
    if (ref.missing) {
      log.warn(`Referenced but missing: ${ref.ref}`);
      summary.push({ name: path.basename(ref.ref), origin: ref.ref, missing: true });
      continue;
    }
    const dest = path.join(outDir, path.basename(ref.absolute));
    await copyFile(ref.absolute, dest);
    const stat = await readFile(ref.absolute, "utf8");
    summary.push({ name: path.basename(dest), origin: ref.ref, bytes: stat.length });
  }
  // Also copy the HTML for reference.
  await writeFile(path.join(outDir, "_template.html"), detected.html);
  await writeFile(
    path.join(outDir, "_pattern.json"),
    JSON.stringify({ pattern: PATTERN.EXTERNAL_SCRIPTS, protoPath }, null, 2)
  );
  await writeFile(path.join(outDir, "_manifest.json"), JSON.stringify(summary, null, 2));
  log.ok(`Copied ${summary.length} external script(s) → ${path.relative(projectRoot, outDir)}/`);
  log.table(summary.map((s) => ({ name: s.name, origin: s.origin, bytes: s.bytes ?? "" })));
}

function parseArgs(arr) {
  const out = {};
  for (const a of arr) {
    if (a.startsWith("--proto=")) out.proto = a.slice("--proto=".length);
    else if (a.startsWith("--out=")) out.out = a.slice("--out=".length);
  }
  return out;
}

main().catch((err) => {
  log.err(err.message || String(err));
  exit(1);
});
