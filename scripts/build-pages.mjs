// Generate per-screen HTML pages from better-ui.config.json + the JSX
// modules in pages/_shared/jsx/. Idempotent — skips writes when content
// is unchanged.

import { mkdir, readFile, writeFile, access, copyFile, stat } from "node:fs/promises";
import { constants as fsc } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exit, cwd, argv } from "node:process";

import { log } from "./lib/log.mjs";
import { loadConfig, validateConfig, projectPaths } from "./lib/config.mjs";

const args = parseArgs(argv.slice(2));
const projectRoot = cwd();

async function main() {
  const cfg = await loadConfig({ projectRoot });
  const errors = validateConfig(cfg);
  if (errors.length) {
    log.err("Invalid config:");
    for (const e of errors) log.info(`  - ${e}`);
    exit(2);
  }

  const paths = projectPaths(cfg, projectRoot);
  await mkdir(paths.pages, { recursive: true });
  await mkdir(paths.sharedJsx, { recursive: true });
  await mkdir(paths.sharedVendor, { recursive: true });

  // Copy template CSS / page-shell into pages/_shared/ if missing.
  await ensureSharedAssets(paths);

  // Load JSX sources.
  const sharedJsx = await readJsxOrEmpty(path.join(paths.sharedJsx, "shared.jsx"));
  const pageShellJsx = await readJsxOrEmpty(path.join(paths.sharedJsx, "page-shell.jsx"));

  let written = 0;
  let skipped = 0;
  const out = [];

  for (const [flow, flowCfg] of Object.entries(cfg.flows)) {
    const flowJsxPath = path.resolve(projectRoot, flowCfg.jsxModule);
    const flowJsx = await readJsxOrEmpty(flowJsxPath);
    if (!flowJsx) {
      log.warn(`Flow "${flow}" JSX module not found: ${flowCfg.jsxModule}`);
    }
    const flowDir = path.join(paths.pages, flow);
    await mkdir(flowDir, { recursive: true });

    for (const screen of flowCfg.screens) {
      const html = renderPage({
        cfg,
        flow,
        flowCfg,
        screen,
        sharedJsx,
        flowJsx,
        pageShellJsx,
      });
      const file = path.join(flowDir, `${screen.step}.html`);
      const wrote = await writeIfChanged(file, html);
      out.push({ flow, step: screen.step, file: path.relative(projectRoot, file), bytes: html.length, wrote });
      if (wrote) written += 1;
      else skipped += 1;
    }
  }

  if (!args.quiet) {
    log.ok(`Built ${written} page(s); ${skipped} unchanged`);
    log.table(out.map((r) => ({ file: r.file, bytes: r.bytes, wrote: r.wrote ? "yes" : "skip" })));
  }
}

function renderPage({ cfg, flow, flowCfg, screen, sharedJsx, flowJsx, pageShellJsx }) {
  const { width } = cfg.viewport || { width: 1536 };
  const bgPath = `../../reference/background/${flow}/${screen.step}.png`;
  const label = screen.label || screen.step;
  const props = (screen.props || "").trim();
  const propsStr = props ? ` ${props}` : "";
  const topMenu = Array.isArray(flowCfg.topMenu) ? flowCfg.topMenu : [];
  const topMenuJson = JSON.stringify(topMenu);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=${width}, initial-scale=1">
<title>${escapeHtml(flow)} · ${escapeHtml(label)}</title>
<link rel="stylesheet" href="../_shared/theme.css">
<link rel="stylesheet" href="../_shared/components.css">
</head>
<body class="demo">
<div class="backdrop" style="background-image: url('${bgPath}');"></div>
<div id="root"></div>

<script src="../_shared/vendor/react.development.js"></script>
<script src="../_shared/vendor/react-dom.development.js"></script>
<script src="../_shared/vendor/babel-standalone.js"></script>

<script type="text/babel" data-presets="react">
${sharedJsx || "// shared.jsx is empty or missing"}
</script>
<script type="text/babel" data-presets="react">
${flowJsx || `// ${flow}.jsx is empty or missing`}
</script>
<script type="text/babel" data-presets="react">
${pageShellJsx || "// page-shell.jsx is empty or missing"}
</script>
<script type="text/babel" data-presets="react">
function MountedScreen() {
  const topMenu = ${topMenuJson};
  return (
    <PageShell flow="${flow}" step="${screen.step}" topMenu={topMenu} render={ctx => (
      <${screen.component}${propsStr} />
    )} />
  );
}
ReactDOM.createRoot(document.getElementById("root")).render(<MountedScreen />);
</script>

</body>
</html>
`;
}

async function ensureSharedAssets(paths) {
  const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const templates = path.join(pluginRoot, "templates");
  const copies = [
    [path.join(templates, "theme.css"), path.join(paths.shared, "theme.css")],
    [path.join(templates, "components.css"), path.join(paths.shared, "components.css")],
    [path.join(templates, "page-shell.jsx"), path.join(paths.sharedJsx, "page-shell.jsx")],
  ];
  for (const [src, dst] of copies) {
    try {
      await access(dst, fsc.R_OK);
    } catch {
      try {
        await copyFile(src, dst);
      } catch {
        // Template may not exist yet; that's OK, page will degrade gracefully.
      }
    }
  }
}

async function readJsxOrEmpty(p) {
  try {
    return await readFile(p, "utf8");
  } catch {
    return "";
  }
}

async function writeIfChanged(filePath, content) {
  try {
    const existing = await readFile(filePath, "utf8");
    if (existing === content) return false;
  } catch {
    // file doesn't exist yet
  }
  await writeFile(filePath, content);
  return true;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function parseArgs(arr) {
  const out = { quiet: false };
  for (const a of arr) {
    if (a === "--quiet") out.quiet = true;
  }
  return out;
}

main().catch((err) => {
  log.err(err.message || String(err));
  exit(1);
});
