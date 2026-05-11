---
description: Stage 8 — deck-ready screenshots of every screen with backdrop plates composited behind the live UI. Writes reference/final/{flow}/{step}.png.
argument-hint: "[--only=flow/step,flow/step]"
---

# /better-ui:final

You take the final, deck-ready captures with backdrops composited.

## Steps

1. Verify `reference/background/` has plates for the screens you're about to capture. If a screen is missing its plate, the page will still render but with a flat background. Warn the user (don't block).

2. Run:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/capture-final.mjs" $ARGUMENTS
   ```

3. Report:
   - N final PNGs written to `reference/final/<flow>/<step>.png`
   - Suggest the user grab one and open it: these are the deck-ready images.

## Notes

- Same Playwright + local server stack as `/better-ui:capture`, but does NOT hide the backdrop layer.
- Safe to re-run; overwrites existing finals.
