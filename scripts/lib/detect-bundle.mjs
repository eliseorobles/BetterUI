// Detect the bundling pattern of a prototype HTML file.
//
// Patterns:
//   v1 inline-manifest: <script type="__bundler/manifest">…</script> + <script type="__bundler/template">…</script>
//   v2 external-scripts: standard <script type="text/babel" src="…"> with sibling .jsx files
//   unknown: caller must adapt manually

import { readFile, access } from "node:fs/promises";
import { constants as fsc } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

export const PATTERN = Object.freeze({
  INLINE_MANIFEST: "inline-manifest",
  EXTERNAL_SCRIPTS: "external-scripts",
  UNKNOWN: "unknown",
});

export async function detectBundle(protoPath) {
  const html = await readFile(protoPath, "utf8");
  const manifestOpen = '<script type="__bundler/manifest">';
  const templateOpen = '<script type="__bundler/template">';
  if (html.includes(manifestOpen) && html.includes(templateOpen)) {
    return {
      pattern: PATTERN.INLINE_MANIFEST,
      protoPath,
      html,
    };
  }
  const babelRefs = [...html.matchAll(/<script[^>]+type=["']text\/babel["'][^>]+src=["']([^"']+)["']/g)].map((m) => m[1]);
  if (babelRefs.length > 0) {
    const dir = path.dirname(protoPath);
    const resolved = [];
    for (const ref of babelRefs) {
      const candidate = path.resolve(dir, ref);
      try {
        await access(candidate, fsc.R_OK);
        resolved.push({ ref, absolute: candidate });
      } catch {
        resolved.push({ ref, absolute: candidate, missing: true });
      }
    }
    return {
      pattern: PATTERN.EXTERNAL_SCRIPTS,
      protoPath,
      html,
      babelRefs: resolved,
    };
  }
  return { pattern: PATTERN.UNKNOWN, protoPath, html };
}

export function parseInlineManifest(html) {
  const manifestOpen = '<script type="__bundler/manifest">\n';
  const templateOpen = '<script type="__bundler/template">\n';
  const manifestStart = html.indexOf(manifestOpen);
  const templateStart = html.indexOf(templateOpen);
  if (manifestStart === -1 || templateStart === -1) {
    throw new Error("Inline manifest pattern markers not found.");
  }
  const manifestContentStart = manifestStart + manifestOpen.length;
  const manifestContentEnd = html.indexOf("\n  </script>", manifestContentStart);
  if (manifestContentEnd === -1) throw new Error("Could not find end of manifest <script>.");
  const manifest = JSON.parse(html.slice(manifestContentStart, manifestContentEnd).trim());

  const templateContentStart = templateStart + templateOpen.length;
  const templateContentEnd = html.lastIndexOf("\n  </script>");
  if (templateContentEnd <= templateContentStart) throw new Error("Could not find end of template <script>.");
  const templateRaw = html.slice(templateContentStart, templateContentEnd).trim();
  let template = templateRaw;
  try {
    template = JSON.parse(templateRaw);
  } catch {
    // template may be raw HTML, not JSON-encoded
  }

  return { manifest, template };
}

export function decodeManifestEntry(entry) {
  const buf = Buffer.from(entry.data, "base64");
  return entry.compressed ? gunzipSync(buf) : buf;
}

export function sniffAssetName(id, mime, text) {
  if (!text) {
    const ext = mime?.startsWith("font/") ? "woff2" : (mime?.split("/")?.[1] || "bin");
    return `asset-${id.slice(0, 8)}.${ext}`;
  }
  if (text.startsWith("/**") && text.includes("react.development")) return "react.development.js";
  if (text.startsWith("/**") && text.includes("react-dom.development")) return "react-dom.development.js";
  if (text.startsWith("!function") && text.includes("Babel")) return "babel-standalone.js";
  const headerMatch = text.match(/\/\/[ \t]*([A-Z][\w\s\/]+(?:flow|module|screens|components|shared)[\w\s\/]*)/i);
  if (headerMatch && mime?.includes("jsx")) {
    const slug = headerMatch[1].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return `${slug}.jsx`;
  }
  if (mime?.includes("jsx")) return `module-${id.slice(0, 8)}.jsx`;
  if (mime?.includes("javascript")) return `script-${id.slice(0, 8)}.js`;
  if (mime?.includes("css")) return `styles-${id.slice(0, 8)}.css`;
  return `asset-${id.slice(0, 8)}.txt`;
}

export function extractStyleBlocks(html) {
  return [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1].trim());
}
