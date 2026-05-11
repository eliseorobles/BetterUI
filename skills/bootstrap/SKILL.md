---
description: End-to-end Better UI pipeline. Extract, configure, build, capture, improve, plate, index, and final-capture in one go, with cost gates before any AI-image stage.
argument-hint: "[path/to/prototype.html]"
---

# /better-ui:bootstrap

You orchestrate the full Better UI pipeline. Be deliberate and surface costs before any AI call. The user trusts you to **not** start a $1+ image generation pass without explicit confirmation.

## Inputs

- `$ARGUMENTS` may contain a path to a prototype HTML file. If empty, ask the user.

## Stage 0 — preflight

1. Check `better-ui.config.json` exists in `cwd()`. If yes, ask the user via AskUserQuestion whether to **reuse the existing config** (preferred) or **regenerate from scratch** (overwrites). If no config, you'll generate one.
2. Run `/better-ui:setup` semantics: `node "${CLAUDE_PLUGIN_ROOT}/scripts/setup-env.mjs" --check-only`. If exit code 2, route to the setup skill flow (ask for key, pipe in, install playwright) before continuing.

## Stage 1 — extract

Resolve the prototype path. If `$ARGUMENTS` is empty and no `config.prototype` exists, ask the user for the path.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/extract-bundle.mjs" --proto="<resolved path>"
```

If `extract-bundle.mjs` reports `pattern: unknown`, stop and tell the user — they need to manually drop JSX files into `.better-ui/extracted/` before continuing, or hand-author `better-ui.config.json`. Offer to open the prototype HTML and inspect it together.

## Stage 2 — configure (only if regenerating or missing)

Invoke the `bu-configurer` subagent via the Agent tool. Pass it the project root and instruct it to:

1. Read `.better-ui/extracted/`
2. Draft `better-ui.config.json`
3. Write `.better-ui/prompts/style-preamble.md` and `.better-ui/prompts/strip-ui.md`
4. Copy extracted JSX modules to `pages/_shared/jsx/`

When the subagent returns, **show the user a summary** of what was inferred (flow count, screen count per flow, style direction). Use AskUserQuestion to ask whether to (a) proceed as-is, (b) edit specific fields (offer to open the config in Read), or (c) regenerate with different focus.

## Stage 3 — build pages

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/build-pages.mjs"
```

Confirm the page count looks right.

## Stage 4 — capture raw

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/capture-screens.mjs"
```

Verify `reference/raw/<flow>/*.png` files appeared.

## Stage 5 — improve (COST GATE)

Compute `count × $0.04 USD` from the config (`config.image.estimatedCostPerImageUsd`). Show the user via AskUserQuestion:

> Run improve pass on N screens · ~$X.XX · ~Y min · proceed / pick subset / skip?

If proceed:
```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/improve-screens.mjs"
```

If subset: ask which `flow/step` keys, then add `--only=...`.

## Stage 6 — plates (COST GATE)

Same UX as Stage 5, but for `bg-plates.mjs`. The user may want to plate only a subset they're happy with.

## Stage 7 — index

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/build-index.mjs"
```

## Stage 8 — final capture

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/capture-final.mjs"
```

## Summary

Print a final block:

- Pages built: N
- Raw captures: N
- Improved mockups: N  ($X.XX spent)
- Backdrop plates: N  ($X.XX spent)
- Final captures: N
- Open `pages/index.html` in a browser to review.

If any stage was skipped, list what's missing and the exact command to fill the gap.

## Failure modes

- If any script exits non-zero, stop the pipeline and report the script + exit code. Don't proceed to the next stage.
- If the user declines a cost gate, mark that stage skipped and continue to the next non-AI stage.
