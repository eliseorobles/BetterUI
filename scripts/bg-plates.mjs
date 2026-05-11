// Stage 6: strip-UI pass. Input is the improved mockup; output is an
// ambient backdrop plate with all UI/text removed. Writes to
// reference/background/{flow}/{step}.png.

import { mkdir, readFile, writeFile, access, stat } from "node:fs/promises";
import { constants as fsc } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exit, cwd, argv } from "node:process";

import { log } from "./lib/log.mjs";
import { loadConfig, validateConfig, listTargets, projectPaths } from "./lib/config.mjs";
import { resolveKey } from "./lib/env.mjs";
import { editImage, OpenAIImageError, estimateCostUsd, estimateWallTimeMs } from "./lib/openai-image.mjs";

const args = parseArgs(argv.slice(2));
const projectRoot = cwd();

async function main() {
  const cfg = await loadConfig({ projectRoot });
  const errors = validateConfig(cfg);
  if (errors.length) {
    for (const e of errors) log.err(e);
    exit(2);
  }
  const paths = projectPaths(cfg, projectRoot);
  const { key } = await resolveKey({ projectRoot });
  if (!key) {
    log.err("OPENAI_API_KEY missing. Run /better-ui:setup first.");
    exit(2);
  }

  const targets = listTargets(cfg, { onlyArg: args.only });
  const todo = [];
  for (const t of targets) {
    const inPath = path.join(paths.improved, t.flow, `${t.step}.png`);
    const outPath = path.join(paths.background, t.flow, `${t.step}.png`);
    try {
      await access(inPath, fsc.R_OK);
    } catch {
      log.warn(`Missing improved: ${path.relative(projectRoot, inPath)} — skip`);
      continue;
    }
    if (!args.force) {
      try {
        const s = await stat(outPath);
        log.info(`skip ${t.flow}/${t.step} (${s.size}B exists; --force to overwrite)`);
        continue;
      } catch { /* not yet */ }
    }
    todo.push({ target: t, inPath, outPath });
  }

  if (todo.length === 0) {
    log.ok("Nothing to plate.");
    exit(0);
  }

  const cost = estimateCostUsd({ count: todo.length, perImageUsd: cfg.image.estimatedCostPerImageUsd || 0.04 });
  const wallMs = estimateWallTimeMs({ count: todo.length, delayMs: cfg.image.delayMs || 13000 });
  log.info(`Planning ${todo.length} backdrop(s); est ~$${cost} USD, ~${Math.round(wallMs / 60000)} min`);

  if (args.dryRun) {
    log.ok("Dry-run complete; no API calls made.");
    exit(0);
  }

  for (const flow of new Set(todo.map((x) => x.target.flow))) {
    await mkdir(path.join(paths.background, flow), { recursive: true });
  }

  const stripPrompt = await resolveStripPrompt(cfg);
  const delayMs = cfg.image.delayMs || 13000;

  for (let i = 0; i < todo.length; i += 1) {
    const { target, inPath, outPath } = todo[i];
    log.step(i + 1, todo.length, `plate ${target.flow}/${target.step} (${cfg.image.model}, ${cfg.image.size}, ${cfg.image.quality})`);
    try {
      const png = await editImage({
        apiKey: key,
        imagePath: inPath,
        prompt: stripPrompt,
        model: cfg.image.model,
        size: cfg.image.size,
        quality: cfg.image.quality,
      });
      await writeFile(outPath, png);
    } catch (err) {
      if (err instanceof OpenAIImageError) {
        log.err(`OpenAI error: ${err.message}`);
        exit(4);
      }
      throw err;
    }
    if (i < todo.length - 1) await sleep(delayMs);
  }
  log.ok("Plate pass complete.");
}

async function resolveStripPrompt(cfg) {
  if (typeof cfg.style?.stripPrompt === "string" && cfg.style.stripPrompt.trim().length > 0) {
    return cfg.style.stripPrompt.trim();
  }
  const candidates = [
    path.join(projectRoot, ".better-ui", "prompts", "strip-ui.md"),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "templates", "prompts", "strip-ui.md"),
  ];
  for (const c of candidates) {
    try {
      const txt = await readFile(c, "utf8");
      if (txt.trim()) return txt.trim();
    } catch { /* next */ }
  }
  throw new Error("No strip-UI prompt found. Set config.style.stripPrompt or write .better-ui/prompts/strip-ui.md.");
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function parseArgs(arr) {
  const out = { only: null, force: false, dryRun: false };
  for (const a of arr) {
    if (a.startsWith("--only=")) out.only = a.slice("--only=".length);
    else if (a === "--force") out.force = true;
    else if (a === "--dry-run") out.dryRun = true;
  }
  return out;
}

main().catch((err) => {
  log.err(err.message || String(err));
  exit(1);
});
