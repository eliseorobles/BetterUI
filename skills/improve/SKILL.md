---
description: Stage 5 — gpt-image-2 improve pass. Polishes each raw screenshot into a high-fidelity editorial mockup. ALWAYS shows cost estimate before calling the API.
argument-hint: "[--only=flow/step,flow/step] [--force]"
---

# /better-ui:improve

You run the UI improve pass via `gpt-image-2 /v1/images/edits`. **This costs money. Always confirm before calling the API.**

## Steps

1. Dry-run first to compute the cost:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/improve-screens.mjs" --dry-run $ARGUMENTS
   ```

   This prints `Planning N image edit(s); est ~$X.XX USD, ~Y min`.

2. Use AskUserQuestion to confirm:

   > Run improve pass on N screens · ~$X.XX USD · ~Y min · proceed / pick subset / cancel?

   - **Proceed**: continue to step 3.
   - **Pick subset**: ask which `flow/step` keys, then re-dry-run with `--only=...` to confirm the new cost. Loop until the user accepts.
   - **Cancel**: stop here. Report no charges incurred.

3. Run the actual pass:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/improve-screens.mjs" $ARGUMENTS
   ```

4. After completion, report:
   - N images written to `reference/improved/<flow>/<step>.png`
   - Estimated cost
   - Suggest spot-checking 1–2 outputs by reading them (Claude Code inlines PNG previews).

## Notes

- Without `--force`, the script skips screens that already have an improved PNG. Tell the user to add `--force` if they want to regenerate.
- If the script reports 429 retry exhaustion, suggest waiting a few minutes and retrying.
- If the user wants to tweak the prompt for a single screen, point them at `config.flows.<flow>.screens[].hint` and `config.style.preamble`.
