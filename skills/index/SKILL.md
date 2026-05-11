---
description: Stage 7 — build pages/index.html, the thumbnail navigator. Uses improved → raw → empty-tile fallback chain for each thumb.
---

# /better-ui:index

You rebuild the project's screen navigator.

## Steps

1. Run:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/build-index.mjs"
   ```

2. Report the file path and total tile count.

3. Tell the user how to open it: `open pages/index.html` on macOS, or start a local server with `python3 -m http.server 8765` (or any static server) and visit `http://127.0.0.1:8765/pages/index.html` so the relative thumb URLs resolve.

## Notes

- Re-run any time after a fresh improve pass so the thumbs update.
- No network, no API key needed.
