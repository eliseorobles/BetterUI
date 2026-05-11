---
description: Stage 1 — decode a React/JSX prototype HTML into editable JSX assets under .better-ui/extracted/. Auto-detects inline-manifest and external-scripts patterns.
argument-hint: "<path/to/prototype.html> [--out=<dir>]"
---

# /better-ui:extract

You decode a prototype HTML bundle so the rest of the pipeline can read its JSX.

## Steps

1. If `$ARGUMENTS` does not contain a `.html` path, ask the user for one.
2. Run:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/extract-bundle.mjs" --proto="<path>" $ARGUMENTS
   ```

3. The script prints a manifest table. Report the pattern detected, the file count, and the first few asset names. If pattern is `unknown`, explain the situation: the user must drop JSX files into `.better-ui/extracted/` themselves, or use a prototype that matches one of the supported patterns (inline-manifest, external-scripts).

4. Suggest the next step:
   - If the user is following the full pipeline: `/better-ui:configure`
   - If they only wanted extraction (e.g. to inspect the JSX): point them at the output directory.

## Notes

- This is read-only on the prototype HTML. It writes only to `.better-ui/extracted/` (or the `--out` directory if specified).
- Safe to re-run; it overwrites previous extractions.
