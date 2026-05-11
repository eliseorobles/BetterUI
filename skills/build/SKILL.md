---
description: Stage 2b — regenerate per-screen HTML pages from better-ui.config.json + the JSX in pages/_shared/jsx/.
argument-hint: "[--quiet]"
---

# /better-ui:build

You rebuild the demo's per-screen HTML pages. Idempotent — unchanged pages are skipped.

## Steps

1. Run:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/build-pages.mjs" $ARGUMENTS
   ```

2. Report the page count and any skipped pages.

3. If the script reports a missing JSX module (warning), tell the user the exact `jsxModule` path that's missing and suggest fixing the path in `better-ui.config.json` or copying the file from `.better-ui/extracted/`.

4. Suggest the next step: `/better-ui:capture` if `reference/raw/` is empty, otherwise refresh the browser.

## Notes

- This script does not need a network or an OpenAI key.
- It auto-copies `theme.css`, `components.css`, and `page-shell.jsx` from the plugin's `templates/` into `pages/_shared/` if missing. It will not overwrite if the user has already customized them.
