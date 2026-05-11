// Consistency contract verifier. Non-zero exit on first violation.
//
// Checks:
//   1. Every pages/{flow}/{step}.html links _shared/theme.css + _shared/components.css and has <div class="backdrop">.
//   2. Path symmetry: for each flow/step in config, pages/{flow}/{step}.html exists.
//   3. No <img src="..."> references reference/improved/* (only background plates may be used, and only as CSS background-image).

import { readFile, access } from "node:fs/promises";
import { constants as fsc } from "node:fs";
import path from "node:path";
import { exit, cwd } from "node:process";

import { log } from "./lib/log.mjs";
import { loadConfig, validateConfig, projectPaths } from "./lib/config.mjs";

const projectRoot = cwd();

async function main() {
  const cfg = await loadConfig({ projectRoot });
  const errors = validateConfig(cfg);
  if (errors.length) {
    for (const e of errors) log.err(e);
    exit(2);
  }
  const paths = projectPaths(cfg, projectRoot);

  const violations = [];

  for (const [flow, flowCfg] of Object.entries(cfg.flows)) {
    for (const screen of flowCfg.screens) {
      const file = path.join(paths.pages, flow, `${screen.step}.html`);
      try {
        await access(file, fsc.R_OK);
      } catch {
        violations.push({ kind: "missing-page", file: path.relative(projectRoot, file) });
        continue;
      }
      const html = await readFile(file, "utf8");
      if (!html.includes("_shared/theme.css")) {
        violations.push({ kind: "missing-theme-link", file: path.relative(projectRoot, file) });
      }
      if (!html.includes("_shared/components.css")) {
        violations.push({ kind: "missing-components-link", file: path.relative(projectRoot, file) });
      }
      if (cfg.consistency?.requirePageShell !== false && !html.includes('class="backdrop"')) {
        violations.push({ kind: "missing-backdrop-div", file: path.relative(projectRoot, file) });
      }
      if (cfg.consistency?.forbidImprovedAsImg !== false) {
        const imgRefs = [...html.matchAll(/<img[^>]+src=["']([^"']*reference\/improved\/[^"']+)["']/g)].map((m) => m[1]);
        for (const ref of imgRefs) {
          violations.push({ kind: "improved-as-img", file: path.relative(projectRoot, file), ref });
        }
      }
    }
  }

  if (violations.length === 0) {
    log.ok("Verifier passed. No violations.");
    exit(0);
  }
  log.err(`Verifier found ${violations.length} violation(s):`);
  log.table(violations);
  exit(1);
}

main().catch((err) => {
  log.err(err.message || String(err));
  exit(1);
});
