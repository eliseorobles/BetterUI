// Multipart POST to /v1/images/edits with retry + pacing. Never logs the key.

import { readFile } from "node:fs/promises";
import path from "node:path";

const ENDPOINT = "https://api.openai.com/v1/images/edits";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class OpenAIImageError extends Error {
  constructor(message, { status, body } = {}) {
    super(message);
    this.name = "OpenAIImageError";
    this.status = status;
    this.body = body;
  }
}

export async function editImage({
  apiKey,
  imagePath,
  prompt,
  model = "gpt-image-2",
  size = "1536x1024",
  quality = "medium",
  n = 1,
  timeoutMs = 180_000,
  maxAttempts = 3,
  retryBaseMs = 30_000,
}) {
  if (!apiKey) throw new OpenAIImageError("Missing OpenAI API key.");
  if (!imagePath) throw new OpenAIImageError("Missing imagePath.");
  if (!prompt) throw new OpenAIImageError("Missing prompt.");

  const buffer = await readFile(imagePath);
  const blob = new Blob([buffer], { type: "image/png" });

  let attempt = 0;
  while (true) {
    attempt += 1;
    const form = new FormData();
    form.append("model", model);
    form.append("prompt", prompt);
    form.append("size", size);
    form.append("quality", quality);
    form.append("n", String(n));
    form.append("image", blob, path.basename(imagePath));

    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), timeoutMs);
    let res, text;
    try {
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}` },
        body: form,
        signal: controller.signal,
      });
      text = await res.text();
    } catch (err) {
      clearTimeout(t);
      if (attempt >= maxAttempts) {
        throw new OpenAIImageError(`Network error after ${attempt} attempts: ${err.message}`);
      }
      const wait = retryBaseMs;
      await sleep(wait);
      continue;
    }
    clearTimeout(t);

    if (!res.ok) {
      let msg = text;
      try {
        msg = JSON.parse(text)?.error?.message || text;
      } catch {
        /* ignore */
      }
      const retryable = res.status === 429 || (res.status >= 500 && res.status < 600);
      if (retryable && attempt < maxAttempts) {
        await sleep(retryBaseMs);
        continue;
      }
      throw new OpenAIImageError(`HTTP ${res.status}: ${msg}`, { status: res.status, body: text });
    }

    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      throw new OpenAIImageError(`Failed to parse OpenAI response: ${e.message}`, { body: text });
    }
    const b64 = json?.data?.[0]?.b64_json;
    if (!b64) {
      throw new OpenAIImageError("OpenAI response missing data[0].b64_json", { body: text });
    }
    return Buffer.from(b64, "base64");
  }
}

export function estimateCostUsd({ count, perImageUsd = 0.04 }) {
  return Math.round(count * perImageUsd * 100) / 100;
}

export function estimateWallTimeMs({ count, delayMs = 13_000, perImageMs = 45_000 }) {
  if (count <= 0) return 0;
  return count * perImageMs + Math.max(0, count - 1) * delayMs;
}
