// Idempotent setup. Verifies the OpenAI key, validates it with /v1/models,
// ensures .gitignore protects .env, and (optionally) installs Playwright.
//
// Exit codes:
//   0  ready
//   2  key missing or invalid (caller skill should prompt the user)
//   3  playwright install failed
//   4  generic error

import { argv, cwd, exit, stdin, env } from "node:process";
import { access } from "node:fs/promises";
import { constants as fsc } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

import { log } from "./lib/log.mjs";
import { resolveKey, writeKey, validateKey, ensureGitignoreContains, GLOBAL_KEY_PATH } from "./lib/env.mjs";

const args = parseArgs(argv.slice(2));
const projectRoot = cwd();

async function main() {
  if (args.acceptKey) {
    const inputKey = await readStdin();
    const scope = args.scope === "global" ? "global" : "project";
    if (!inputKey) {
      log.err("No key provided on stdin. Pipe the key in or omit --accept-key to use stored value.");
      exit(2);
    }
    const valid = await validateKey(inputKey);
    if (!valid.ok && valid.status !== 429) {
      log.err(`Key rejected: ${valid.reason || `HTTP ${valid.status}`}`);
      exit(2);
    }
    const written = await writeKey({ key: inputKey, scope, projectRoot });
    log.ok(`Saved OPENAI_API_KEY to ${shorten(written.path)} (${scope})`);
    if (scope === "project") {
      const added = await ensureGitignoreContains(projectRoot, ".env");
      if (added) log.ok("Added .env to .gitignore");
    }
  }

  const { key, source } = await resolveKey({ projectRoot });
  if (!key) {
    log.err("OPENAI_API_KEY not found.");
    log.info("Set it by piping a key:");
    log.info('  echo "sk-..." | node scripts/setup-env.mjs --accept-key');
    log.info("Or store it manually in one of:");
    log.info(`  ${path.join(projectRoot, ".env")}`);
    log.info(`  ${GLOBAL_KEY_PATH}`);
    exit(2);
  }
  log.ok(`Found OPENAI_API_KEY (source: ${shorten(source)})`);

  if (args.skipValidation) {
    log.warn("Skipping key validation (--skip-validation)");
  } else {
    const v = await validateKey(key);
    if (v.ok) {
      log.ok("Key validated against /v1/models");
    } else if (v.status === 429) {
      log.warn("Rate-limited validating key; treating as valid.");
    } else {
      log.err(`Key validation failed: ${v.reason || `HTTP ${v.status}`}`);
      exit(2);
    }
  }

  if (source && source.endsWith(".env")) {
    const added = await ensureGitignoreContains(projectRoot, ".env");
    if (added) log.ok("Added .env to .gitignore");
  }

  if (args.checkOnly) {
    log.ok("Check-only mode; skipping Playwright install.");
    exit(0);
  }

  const ok = await ensurePlaywright();
  if (!ok) exit(3);

  log.ok("Setup complete.");
  exit(0);
}

function parseArgs(arr) {
  const out = {
    checkOnly: false,
    acceptKey: false,
    skipValidation: false,
    scope: "project",
  };
  for (const a of arr) {
    if (a === "--check-only") out.checkOnly = true;
    else if (a === "--accept-key") out.acceptKey = true;
    else if (a === "--skip-validation") out.skipValidation = true;
    else if (a.startsWith("--scope=")) out.scope = a.slice("--scope=".length).trim();
  }
  return out;
}

function shorten(p) {
  if (!p) return "(none)";
  const home = env.HOME || env.USERPROFILE;
  if (home && p.startsWith(home)) return p.replace(home, "~");
  const rel = path.relative(projectRoot, p);
  if (!rel.startsWith("..")) return `./${rel}`;
  return p;
}

async function readStdin() {
  if (stdin.isTTY) return "";
  let data = "";
  for await (const chunk of stdin) data += chunk;
  return data.trim();
}

async function ensurePlaywright() {
  const pkg = path.join(projectRoot, "node_modules", "playwright", "package.json");
  try {
    await access(pkg, fsc.R_OK);
    log.ok("Playwright already installed.");
    const browserOk = await ensureChromium();
    return browserOk;
  } catch {
    // not installed
  }
  log.info("Installing Playwright (this may take a minute)...");
  const ok = await runCommand("npm", ["install", "--no-audit", "--no-fund", "--no-progress", "--save-dev", "playwright"], { cwd: projectRoot });
  if (!ok) {
    log.err("npm install playwright failed.");
    return false;
  }
  return ensureChromium();
}

async function ensureChromium() {
  log.info("Ensuring Chromium browser binary is available...");
  const ok = await runCommand("npx", ["--yes", "playwright", "install", "chromium"], { cwd: projectRoot });
  if (!ok) {
    log.warn("playwright install chromium failed. Some capture stages may not work.");
    return false;
  }
  log.ok("Chromium ready.");
  return true;
}

function runCommand(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: "inherit", ...opts });
    child.on("close", (code) => resolve(code === 0));
    child.on("error", () => resolve(false));
  });
}

main().catch((err) => {
  log.err(err.message || String(err));
  exit(4);
});
