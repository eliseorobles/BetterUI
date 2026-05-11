// Stage 8: deck-ready screenshots. Real UI + AI backdrop plate composited.
// Same as capture-screens.mjs but does NOT hide the .backdrop layer.

import { mkdir } from "node:fs/promises";
import path from "node:path";
import { exit, cwd, argv } from "node:process";

import { log } from "./lib/log.mjs";
import { loadConfig, validateConfig, listTargets, projectPaths } from "./lib/config.mjs";
import { startServer } from "./lib/server.mjs";
import { captureOne } from "./capture-screens.mjs";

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
  await mkdir(paths.final, { recursive: true });

  const targets = listTargets(cfg, { onlyArg: args.only });
  if (targets.length === 0) {
    log.warn("No targets matched.");
    exit(0);
  }

  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    log.err("Playwright is not installed. Run /better-ui:setup first.");
    exit(3);
  }

  const server = await startServer({
    root: projectRoot,
    host: cfg.server?.host || "127.0.0.1",
    port: cfg.server?.port || 8765,
  });
  log.info(`Local server: ${server.url}`);

  const browser = await chromium.launch();
  try {
    for (let i = 0; i < targets.length; i += 1) {
      const t = targets[i];
      const outFile = path.join(paths.final, t.flow, `${t.step}.png`);
      await mkdir(path.dirname(outFile), { recursive: true });
      await captureOne({ browser, cfg, server, target: t, outFile, withBackdrop: true });
      log.step(i + 1, targets.length, `final ${t.flow}/${t.step} → ${path.relative(projectRoot, outFile)}`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
  log.ok(`Captured ${targets.length} final screenshot(s).`);
}

function parseArgs(arr) {
  const out = { only: null };
  for (const a of arr) {
    if (a.startsWith("--only=")) out.only = a.slice("--only=".length);
  }
  return out;
}

main().catch((err) => {
  log.err(err.message || String(err));
  exit(1);
});
