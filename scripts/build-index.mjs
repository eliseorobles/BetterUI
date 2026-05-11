// Stage 7: thumbnail navigator. pages/index.html with one section per
// flow and a grid of tiles linking into the per-screen pages. Thumb
// fallback chain: improved → raw → solid-color tile.

import { mkdir, writeFile, access } from "node:fs/promises";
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
  await mkdir(paths.pages, { recursive: true });

  const sections = [];
  for (const [flow, flowCfg] of Object.entries(cfg.flows)) {
    const tiles = [];
    for (const screen of flowCfg.screens) {
      const thumb = await pickThumb(paths, flow, screen.step);
      tiles.push({ flow, step: screen.step, label: screen.label || screen.step, thumb });
    }
    sections.push({ flow, label: flowCfg.label || flow, tiles });
  }

  const html = renderIndex({ cfg, sections });
  const out = path.join(paths.pages, "index.html");
  await writeFile(out, html);
  log.ok(`Built ${path.relative(projectRoot, out)} (${sections.length} flows, ${sections.reduce((n, s) => n + s.tiles.length, 0)} tiles)`);
}

async function pickThumb(paths, flow, step) {
  const candidates = [
    { p: path.join(paths.improved, flow, `${step}.png`), rel: `../reference/improved/${flow}/${step}.png` },
    { p: path.join(paths.raw, flow, `${step}.png`), rel: `../reference/raw/${flow}/${step}.png` },
  ];
  for (const c of candidates) {
    try {
      await access(c.p, fsc.R_OK);
      return c.rel;
    } catch { /* next */ }
  }
  return null;
}

function renderIndex({ cfg, sections }) {
  const styleLink = `<link rel="stylesheet" href="_shared/theme.css">\n<link rel="stylesheet" href="_shared/components.css">`;
  const body = sections.map((s) => {
    const tiles = s.tiles.map((t) => `
      <a class="bu-tile" href="${escapeAttr(t.flow)}/${escapeAttr(t.step)}.html">
        ${t.thumb ? `<div class="bu-thumb" style="background-image: url('${escapeAttr(t.thumb)}');"></div>` : `<div class="bu-thumb bu-thumb-empty"></div>`}
        <div class="bu-label"><span class="bu-step">${escapeHtml(t.step)}</span><span class="bu-name">${escapeHtml(t.label)}</span></div>
      </a>`).join("");
    return `
    <section class="bu-section">
      <header class="bu-section-header">
        <h2>${escapeHtml(s.label)}</h2>
        <span class="bu-count">${s.tiles.length} screen${s.tiles.length === 1 ? "" : "s"}</span>
      </header>
      <div class="bu-grid">${tiles}
      </div>
    </section>`;
  }).join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=1536, initial-scale=1">
<title>Better UI · navigator</title>
${styleLink}
<style>
  body.bu-index { background: var(--bg, #f4f1ea); color: var(--ink, #15110b); font-family: var(--sans, system-ui), sans-serif; margin: 0; padding: 48px; }
  .bu-section { margin-bottom: 64px; }
  .bu-section-header { display: flex; align-items: baseline; gap: 16px; margin-bottom: 24px; border-bottom: 1px solid currentColor; padding-bottom: 12px; opacity: 0.95; }
  .bu-section-header h2 { margin: 0; font-family: var(--display, var(--sans, serif)); font-weight: 500; font-size: 28px; letter-spacing: -0.01em; }
  .bu-count { font-family: var(--mono, monospace); font-size: 12px; opacity: 0.6; }
  .bu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
  .bu-tile { display: block; text-decoration: none; color: inherit; border: 1px solid rgba(0,0,0,0.08); border-radius: 4px; overflow: hidden; transition: transform 120ms, box-shadow 120ms; background: rgba(255,255,255,0.5); }
  .bu-tile:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
  .bu-thumb { aspect-ratio: 3 / 2; background-size: cover; background-position: top center; background-color: rgba(0,0,0,0.04); }
  .bu-thumb-empty { background: repeating-linear-gradient(45deg, rgba(0,0,0,0.04), rgba(0,0,0,0.04) 8px, transparent 8px, transparent 16px); }
  .bu-label { padding: 12px 14px; display: flex; flex-direction: column; gap: 2px; }
  .bu-step { font-family: var(--mono, monospace); font-size: 11px; opacity: 0.55; text-transform: uppercase; letter-spacing: 0.04em; }
  .bu-name { font-family: var(--display, var(--sans, serif)); font-size: 16px; font-weight: 500; }
  header.bu-page-header { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 48px; }
  header.bu-page-header h1 { margin: 0; font-family: var(--display, serif); font-weight: 500; letter-spacing: -0.015em; }
  header.bu-page-header small { font-family: var(--mono, monospace); opacity: 0.55; font-size: 12px; }
</style>
</head>
<body class="bu-index">
<header class="bu-page-header">
  <h1>${escapeHtml(cfg.projectName || "Better UI")} · screen navigator</h1>
  <small>${sections.reduce((n, s) => n + s.tiles.length, 0)} total screens · ${cfg.image?.size || ""}</small>
</header>
${body}
</body>
</html>
`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
function escapeAttr(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

main().catch((err) => {
  log.err(err.message || String(err));
  exit(1);
});
