---
description: Append a new screen to better-ui.config.json, scaffold a stub JSX component, regenerate pages, and (optionally) kick off the AI passes for just that screen.
argument-hint: "<flow> <step> [<ComponentName>]"
---

# /better-ui:new-screen

You add a single screen to an existing Better UI project.

## Inputs

- `$ARGUMENTS` should be `<flow> <step> [<ComponentName>]`.
- If less than two args, ask the user.

## Steps

1. Read `better-ui.config.json`. Verify `flows[<flow>]` exists; if not, ask the user whether to create the flow or pick an existing one.

2. Derive `ComponentName` from the args (PascalCase concatenation of `<flow>` + `<step>`, e.g. `buyer` + `pricing-detail` → `BuyerPricingDetail`) unless explicitly provided.

3. Use Edit to **append** the new screen to `flows[<flow>].screens` in `better-ui.config.json`:

   ```jsonc
   { "step": "<step>", "component": "<ComponentName>", "props": "go={ctx.go}", "label": "<title-cased step>", "hint": "" }
   ```

   Place the new entry at the end of the array.

4. Read the flow's JSX module (`flows[<flow>].jsxModule`). Append a minimal stub component if the component name doesn't already exist:

   ```jsx
   function <ComponentName>({ go }) {
     return (
       <section className="bu-stub">
         <h1>{`<flow> · <step>`}</h1>
         <p>Stub. Replace me.</p>
       </section>
     );
   }
   Object.assign(window, { <ComponentName> });
   ```

5. Run the build:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/build-pages.mjs"
   ```

6. Ask via AskUserQuestion whether to capture + improve + plate the new screen now, or leave that for the user's next batch run. If yes:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/capture-screens.mjs" --only="<flow>/<step>"
   # then route through /better-ui:improve and /better-ui:plates with --only=<flow>/<step>
   ```

   Run cost gates as in the regular skills — even a single image needs confirmation.

## Notes

- This skill is for scaffolding only. Edit `pages/_shared/jsx/<flow>.jsx` to implement the real component before capturing.
- The JSX stub appends to whatever module is at `flows[<flow>].jsxModule`. If the module doesn't exist yet, create it with a single export so future appends have a clean target.
