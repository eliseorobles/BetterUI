// Tiny Node-native static file server for capture stages.

import http from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".jsx": "application/jsx; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
};

export function startServer({ root, host = "127.0.0.1", port = 8765 } = {}) {
  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      if (urlPath.includes("..")) {
        res.statusCode = 400;
        res.end("Bad path");
        return;
      }
      let filePath = path.join(root, urlPath);
      let st;
      try {
        st = await stat(filePath);
      } catch {
        res.statusCode = 404;
        res.end(`Not found: ${urlPath}`);
        return;
      }
      if (st.isDirectory()) {
        const idx = path.join(filePath, "index.html");
        try {
          const ist = await stat(idx);
          if (ist.isFile()) {
            filePath = idx;
            st = ist;
          } else {
            res.statusCode = 404;
            res.end(`No index.html in ${urlPath}`);
            return;
          }
        } catch {
          res.statusCode = 404;
          res.end(`No index.html in ${urlPath}`);
          return;
        }
      }
      res.setHeader("Content-Type", MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream");
      res.setHeader("Content-Length", String(st.size));
      res.setHeader("Cache-Control", "no-store");
      createReadStream(filePath).pipe(res);
    } catch (err) {
      res.statusCode = 500;
      res.end(`Server error: ${err.message}`);
    }
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      resolve({
        host,
        port,
        url: `http://${host}:${port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}
