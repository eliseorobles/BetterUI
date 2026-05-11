---
description: Stage 4 — Playwright-driven raw screenshots of every screen in the config. No backdrop. Writes reference/raw/{flow}/{step}.png.
argument-hint: "[--only=flow/step,flow/step]"
---

# /better-ui:capture

You take raw, backdrop-free screenshots of every demo screen.

## Steps

1. Run:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/capture-screens.mjs" $ARGUMENTS
   ```

2. Read the output: it prints one line per screen with the file path. Report the total count.

3. If the script exits non-zero with "Playwright is not installed", route the user to `/better-ui:setup` and stop.

4. Suggest the next step: `/better-ui:improve` to generate polished mockups, OR open one of the raw PNGs in a viewer to spot-check.

## Notes

- Starts a local Node server on the port from `config.server.port` (default 8765) and tears it down when done.
- Uses the viewport from `config.viewport` (default 1536×1024 @2x).
- Adds `body.no-backdrop` and hides the demo banner before each shot so the raw image is pure UI.
