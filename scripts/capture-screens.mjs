// Stage 4: raw screenshots. Real UI, no backdrop.
//
// Walks every flow/screen in better-ui.config.json and captures
// reference/raw/{flow}/{step}.png at the configured viewport.

import { mkdir } from "node:fs/promises";
import path from "node:path";
import { exit, cwd, argv } from "node:process";

import { log } from "./lib/log.mjs";
import { loadConfig, validateConfig, listTargets, projectPaths } from "./lib/config.mjs";
import { startServer } from "./lib/server.mjs";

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
  await mkdir(paths.raw, { recursive: true });

  const targets = listTargets(cfg, { onlyArg: args.only });
  if (targets.length === 0) {
    log.warn("No targets matched.");
    exit(0);
  }

  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch (err) {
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
      const outFile = path.join(paths.raw, t.flow, `${t.step}.png`);
      await mkdir(path.dirname(outFile), { recursive: true });
      await captureOne({ browser, cfg, server, target: t, outFile, withBackdrop: false });
      log.step(i + 1, targets.length, `raw ${t.flow}/${t.step} → ${path.relative(projectRoot, outFile)}`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
  log.ok(`Captured ${targets.length} raw screenshot(s).`);
}

export async function captureOne({ browser, cfg, server, target, outFile, withBackdrop }) {
  const viewport = cfg.viewport || { width: 1536, height: 1024, deviceScaleFactor: 2 };
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.deviceScaleFactor || 2,
  });
  const page = await context.newPage();
  const url = `${server.url}/pages/${target.flow}/${target.step}.html?bare=1`;
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => document.querySelector("#root")?.children.length > 0,
    null,
    { timeout: 15000 }
  );
  if (!withBackdrop) {
    await page.addStyleTag({
      content: ".backdrop, body.demo .backdrop { display: none !important; } .demo-banner { display: none !important; }",
    });
  } else {
    await page.addStyleTag({
      content: ".demo-banner { display: none !important; }",
    });
  }
  await page.waitForTimeout(800);
  await page.screenshot({
    path: outFile,
    fullPage: false,
    clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
  });
  await context.close();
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
