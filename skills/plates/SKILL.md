---
description: Stage 6 — gpt-image-2 strip-UI pass. Generates ambient backdrop plates from improved mockups (real UI sits on top later). ALWAYS shows cost estimate before calling the API.
argument-hint: "[--only=flow/step,flow/step] [--force]"
---

# /better-ui:plates

You run the strip-UI pass to produce backdrop plates. **This costs money. Always confirm before calling the API.**

## Steps

1. Verify `reference/improved/` has at least one PNG. If not, tell the user to run `/better-ui:improve` first and stop.

2. Dry-run for the cost estimate:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/bg-plates.mjs" --dry-run $ARGUMENTS
   ```

3. Use AskUserQuestion to confirm:

   > Run plate pass on N screens · ~$X.XX USD · ~Y min · proceed / pick subset / cancel?

4. If proceed:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/bg-plates.mjs" $ARGUMENTS
   ```

5. Report:
   - N plates written to `reference/background/<flow>/<step>.png`
   - Estimated cost
   - Open one of the per-screen pages (`pages/<flow>/<step>.html`) in a browser — the plate should now show behind the live UI.

## Notes

- Input is **improved** mockups, not raw screenshots. The improve pass must run first.
- Plates are referenced via `background-image` in the generated pages' `<div class="backdrop">`. Never use them as `<img>` (the verifier blocks this).
