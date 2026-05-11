// Resolve OPENAI_API_KEY in order: process.env → <projectRoot>/.env → ~/.claude/better-ui.env.
// The key is never logged. Returns { key, source } or { key: null, source: null }.

import { readFile, access, writeFile, mkdir, chmod } from "node:fs/promises";
import { constants as fsc } from "node:fs";
import path from "node:path";
import os from "node:os";

const GLOBAL_PATH = path.join(os.homedir(), ".claude", "better-ui.env");

function parseEnvText(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const k = line.slice(0, eq).trim();
    let v = line.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    out[k] = v;
  }
  return out;
}

async function readEnvFile(p) {
  try {
    await access(p, fsc.R_OK);
    return parseEnvText(await readFile(p, "utf8"));
  } catch {
    return null;
  }
}

export async function resolveKey({ projectRoot = process.cwd() } = {}) {
  if (process.env.OPENAI_API_KEY) {
    return { key: process.env.OPENAI_API_KEY, source: "process.env" };
  }
  const projEnv = await readEnvFile(path.join(projectRoot, ".env"));
  if (projEnv?.OPENAI_API_KEY) {
    return { key: projEnv.OPENAI_API_KEY, source: path.join(projectRoot, ".env") };
  }
  const globalEnv = await readEnvFile(GLOBAL_PATH);
  if (globalEnv?.OPENAI_API_KEY) {
    return { key: globalEnv.OPENAI_API_KEY, source: GLOBAL_PATH };
  }
  return { key: null, source: null };
}

export async function readEnvVar(name, { projectRoot = process.cwd() } = {}) {
  if (process.env[name]) return process.env[name];
  const proj = await readEnvFile(path.join(projectRoot, ".env"));
  if (proj?.[name]) return proj[name];
  const glob = await readEnvFile(GLOBAL_PATH);
  if (glob?.[name]) return glob[name];
  return null;
}

export async function writeKey({ key, scope = "project", projectRoot = process.cwd() }) {
  if (!key || !/^sk-/.test(key.trim())) {
    throw new Error("Refusing to write a key that does not start with 'sk-'.");
  }
  const trimmed = key.trim();
  if (scope === "project") {
    const envPath = path.join(projectRoot, ".env");
    await upsertEnvLine(envPath, "OPENAI_API_KEY", trimmed);
    await ensureGitignoreContains(projectRoot, ".env");
    return { path: envPath, scope };
  }
  if (scope === "global") {
    await mkdir(path.dirname(GLOBAL_PATH), { recursive: true });
    await upsertEnvLine(GLOBAL_PATH, "OPENAI_API_KEY", trimmed);
    try {
      await chmod(GLOBAL_PATH, 0o600);
    } catch {
      // best-effort on non-POSIX
    }
    return { path: GLOBAL_PATH, scope };
  }
  throw new Error(`Unknown scope: ${scope}`);
}

async function upsertEnvLine(filePath, key, value) {
  let text = "";
  try {
    text = await readFile(filePath, "utf8");
  } catch {
    text = "";
  }
  const lines = text.split(/\r?\n/);
  let found = false;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim().startsWith(`${key}=`)) {
      lines[i] = `${key}=${value}`;
      found = true;
      break;
    }
  }
  if (!found) {
    if (text && !text.endsWith("\n")) lines.splice(lines.length, 0, "");
    lines.push(`${key}=${value}`);
  }
  await writeFile(filePath, lines.join("\n").replace(/\n+$/, "\n"));
}

export async function ensureGitignoreContains(projectRoot, line) {
  const p = path.join(projectRoot, ".gitignore");
  let text = "";
  try {
    text = await readFile(p, "utf8");
  } catch {
    text = "";
  }
  const has = text.split(/\r?\n/).some((l) => l.trim() === line);
  if (has) return false;
  const next = (text && !text.endsWith("\n") ? `${text}\n` : text) + `${line}\n`;
  await writeFile(p, next);
  return true;
}

export async function validateKey(key, { timeoutMs = 8000 } = {}) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch("https://api.openai.com/v1/models", {
      method: "GET",
      headers: { Authorization: `Bearer ${key}` },
      signal: controller.signal,
    });
    if (res.status === 401) return { ok: false, status: 401, reason: "Invalid or revoked key." };
    if (res.status === 429) return { ok: true, status: 429, reason: "Rate-limited but credentials accepted." };
    if (!res.ok) return { ok: false, status: res.status, reason: `HTTP ${res.status}` };
    return { ok: true, status: res.status };
  } catch (err) {
    if (err.name === "AbortError") return { ok: false, reason: "Validation request timed out." };
    return { ok: false, reason: err.message };
  } finally {
    clearTimeout(t);
  }
}

export const GLOBAL_KEY_PATH = GLOBAL_PATH;
