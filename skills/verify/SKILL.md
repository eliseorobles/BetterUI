---
description: Run the Better UI consistency-contract verifier. Checks every generated page links the shared CSS, has a backdrop div, and does not use improved mockups as <img>.
---

# /better-ui:verify

You run the structural verifier.

## Steps

1. Run:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/verify.mjs"
   ```

2. If exit code 0: report "✓ Verifier passed" and the page count checked.

3. If exit code 1: the script prints a table of violations. Read it. Group by `kind` and present:
   - **missing-page** → tell the user to run `/better-ui:build`.
   - **missing-theme-link** / **missing-components-link** → the page template was tampered with; suggest re-running `/better-ui:build` to overwrite.
   - **missing-backdrop-div** → same as above.
   - **improved-as-img** → critical. A page is referencing `reference/improved/*.png` as an `<img>` source. Only backdrop plates may be referenced (and only as a CSS `background-image`). Open the offending page with Read and propose an Edit to fix.

4. If exit code 2: config invalid. Read `better-ui.config.json` and report which fields are missing.

## Notes

- This skill is structural. It does not run any AI calls or screenshots.
- Useful before generating a deck or shipping a demo — catches stale pages after JSX edits.
