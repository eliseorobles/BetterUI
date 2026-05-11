// Load / save / validate better-ui.config.json. All scripts read from this.

import { readFile, writeFile, access } from "node:fs/promises";
import { constants as fsc } from "node:fs";
import path from "node:path";

export const CONFIG_FILENAME = "better-ui.config.json";
export const SCHEMA_VERSION = 1;

export const DEFAULT_CONFIG = {
  $schema: "https://better-ui.dev/schema/v1.json",
  schemaVersion: SCHEMA_VERSION,
  prototype: null,
  viewport: { width: 1536, height: 1024, deviceScaleFactor: 2 },
  image: {
    model: "gpt-image-2",
    size: "1536x1024",
    quality: "medium",
    delayMs: 13000,
    estimatedCostPerImageUsd: 0.04,
  },
  server: { port: 8765, host: "127.0.0.1" },
  backdrop: { opacity: 0.55, saturation: 0.85 },
  style: { preamble: null, stripPrompt: null },
  flows: {},
  consistency: { requirePageShell: true, forbidImprovedAsImg: true },
};

export async function loadConfig({ projectRoot = process.cwd(), required = true } = {}) {
  const p = path.join(projectRoot, CONFIG_FILENAME);
  try {
    await access(p, fsc.R_OK);
  } catch {
    if (!required) return null;
    const err = new Error(
      `${CONFIG_FILENAME} not found at ${p}. Run /better-ui:bootstrap or /better-ui:configure first.`
    );
    err.code = "ENOCONFIG";
    throw err;
  }
  const raw = await readFile(p, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    throw new Error(`Failed to parse ${CONFIG_FILENAME}: ${e.message}`);
  }
  return mergeWithDefaults(parsed);
}

export async function saveConfig(config, { projectRoot = process.cwd() } = {}) {
  const p = path.join(projectRoot, CONFIG_FILENAME);
  const text = JSON.stringify(config, null, 2) + "\n";
  await writeFile(p, text);
  return p;
}

export function mergeWithDefaults(cfg) {
  const out = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  if (!cfg || typeof cfg !== "object") return out;
  for (const k of Object.keys(cfg)) {
    if (cfg[k] && typeof cfg[k] === "object" && !Array.isArray(cfg[k]) && out[k] && typeof out[k] === "object" && !Array.isArray(out[k])) {
      out[k] = { ...out[k], ...cfg[k] };
    } else {
      out[k] = cfg[k];
    }
  }
  return out;
}

export function validateConfig(cfg) {
  const errors = [];
  if (!cfg.prototype) errors.push("config.prototype is required (path to prototype HTML)");
  if (!cfg.flows || typeof cfg.flows !== "object" || Object.keys(cfg.flows).length === 0) {
    errors.push("config.flows must contain at least one flow");
  } else {
    for (const [name, flow] of Object.entries(cfg.flows)) {
      if (!flow.jsxModule) errors.push(`flows.${name}.jsxModule is required`);
      if (!Array.isArray(flow.screens) || flow.screens.length === 0) {
        errors.push(`flows.${name}.screens must be a non-empty array`);
        continue;
      }
      flow.screens.forEach((s, i) => {
        if (!s.step) errors.push(`flows.${name}.screens[${i}].step is required`);
        if (!s.component) errors.push(`flows.${name}.screens[${i}].component is required`);
      });
    }
  }
  if (!cfg.image?.model) errors.push("config.image.model is required");
  if (!cfg.image?.size) errors.push("config.image.size is required");
  return errors;
}

export function listTargets(cfg, { onlyArg = null } = {}) {
  const filter = onlyArg ? new Set(onlyArg.split(",").map((s) => s.trim()).filter(Boolean)) : null;
  const out = [];
  for (const [flow, flowCfg] of Object.entries(cfg.flows || {})) {
    for (const screen of flowCfg.screens || []) {
      const key = `${flow}/${screen.step}`;
      if (filter && !filter.has(key) && !filter.has(screen.step) && !filter.has(flow)) continue;
      out.push({ flow, ...screen });
    }
  }
  return out;
}

export function projectPaths(cfg, projectRoot = process.cwd()) {
  return {
    root: projectRoot,
    work: path.join(projectRoot, ".better-ui"),
    extracted: path.join(projectRoot, ".better-ui", "extracted"),
    prompts: path.join(projectRoot, ".better-ui", "prompts"),
    pages: path.join(projectRoot, "pages"),
    shared: path.join(projectRoot, "pages", "_shared"),
    sharedJsx: path.join(projectRoot, "pages", "_shared", "jsx"),
    sharedVendor: path.join(projectRoot, "pages", "_shared", "vendor"),
    reference: path.join(projectRoot, "reference"),
    raw: path.join(projectRoot, "reference", "raw"),
    improved: path.join(projectRoot, "reference", "improved"),
    background: path.join(projectRoot, "reference", "background"),
    final: path.join(projectRoot, "reference", "final"),
  };
}
