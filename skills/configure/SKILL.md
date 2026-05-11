---
description: Stage 2a — draft better-ui.config.json from extracted JSX. Invokes the bu-configurer subagent to derive flows, screens, prop signatures, and a style preamble.
argument-hint: "[--force]"
---

# /better-ui:configure

You delegate config drafting to the `bu-configurer` subagent. The result is `better-ui.config.json` at the project root.

## Steps

1. Check `.better-ui/extracted/` exists and is non-empty. If not, tell the user to run `/better-ui:extract <prototype.html>` first. Stop.

2. Check `better-ui.config.json` at project root:
   - If present and `--force` not in `$ARGUMENTS`: ask via AskUserQuestion whether to (a) **merge** (let configurer fill in gaps without overwriting user edits), (b) **overwrite**, or (c) **cancel**.
   - If present and `--force` is in `$ARGUMENTS`: overwrite without asking.

3. Spawn the `bu-configurer` subagent via the Agent tool. Pass a self-contained prompt:

   > You are configuring `<project-name>` at `<projectRoot>`. The extracted JSX is in `.better-ui/extracted/`. Follow your standard process: derive flows / screens / prop signatures, write a per-project style preamble grounded in the prototype's own theme tokens, copy JSX modules into `pages/_shared/jsx/`, and emit `better-ui.config.json`. When done, return a ≤200-word summary of what you inferred.

4. After the subagent returns: read its summary aloud to the user. Then read the freshly-written `better-ui.config.json` (just the `flows` section) and present a one-line-per-screen table:

   ```
   flow     step          component       props
   buyer    today         BuyerToday      go={ctx.go} setActiveDrop={ctx.setActiveDrop}
   ...
   ```

5. Suggest the next step: `/better-ui:build` to generate per-screen HTML.

## Notes

- The subagent has `Write` access — let it handle file creation. Don't second-guess its output unless you spot something obviously wrong (e.g. zero screens detected).
- If the user wants to edit the config before building, open it with Read and let them dictate edits via Edit.
