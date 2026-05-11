const COLORS = {
  reset: "\x1b[0m",
  dim: "\x1b[2m",
  bold: "\x1b[1m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
};

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code, s) => (useColor ? `${code}${s}${COLORS.reset}` : s);

export const log = {
  info(msg) {
    console.log(c(COLORS.cyan, "·"), msg);
  },
  ok(msg) {
    console.log(c(COLORS.green, "✓"), msg);
  },
  warn(msg) {
    console.log(c(COLORS.yellow, "!"), msg);
  },
  err(msg) {
    console.error(c(COLORS.red, "✗"), msg);
  },
  step(idx, total, msg) {
    const tag = c(COLORS.dim, `[${String(idx).padStart(2, "0")}/${total}]`);
    console.log(tag, msg);
  },
  table(rows) {
    if (!rows.length) return;
    const widths = Object.keys(rows[0]).map((k) =>
      Math.max(k.length, ...rows.map((r) => String(r[k] ?? "").length))
    );
    const keys = Object.keys(rows[0]);
    const header = keys.map((k, i) => k.padEnd(widths[i])).join("  ");
    console.log(c(COLORS.dim, header));
    for (const r of rows) {
      console.log(keys.map((k, i) => String(r[k] ?? "").padEnd(widths[i])).join("  "));
    }
  },
  json(obj) {
    console.log(JSON.stringify(obj, null, 2));
  },
  raw: console.log,
};
