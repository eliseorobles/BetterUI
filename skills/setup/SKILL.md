---
description: One-time setup for Better UI. Validates (or prompts for) an OpenAI API key, installs Playwright, and ensures .env is in .gitignore. Idempotent.
argument-hint: "[--check-only] [--scope=project|global]"
---

# /better-ui:setup

You are about to set up the **Better UI** plugin in the current project. Be friendly and brief — the user is bootstrapping; don't write essays.

## Steps

1. Run the setup script first to check current state. Use Bash:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/setup-env.mjs" --check-only $ARGUMENTS
   ```

2. Read the exit code:
   - **0** → setup already complete. Report "✓ Better UI is ready" with the key source (e.g. `./.env` or `~/.claude/better-ui.env`). Suggest the next command: `/better-ui:bootstrap <path/to/prototype.html>` if no `better-ui.config.json` exists yet, otherwise `/better-ui:build`.
   - **2** → key missing or invalid. Proceed to step 3.
   - **3** → Playwright install failed. Tell the user the error and ask them to run `npm i -D playwright && npx playwright install chromium` manually.

3. If a key is needed: use AskUserQuestion to ask **where** to store the key (project `.env` recommended; global `~/.claude/better-ui.env` for reuse across projects; session-only for testing). Then ask the user to paste their key. **Do not echo the key back in your response.**

4. Pipe the key into the setup script with the chosen scope:

   ```bash
   echo "<USER_KEY>" | node "${CLAUDE_PLUGIN_ROOT}/scripts/setup-env.mjs" --accept-key --scope=<project|global>
   ```

5. After acceptance, run the full setup (not `--check-only`) to install Playwright + Chromium:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/setup-env.mjs"
   ```

6. Report the final result tersely:
   - ✓ Key validated
   - ✓ Stored in `./.env` (or wherever)
   - ✓ Playwright + Chromium ready
   - Next: `/better-ui:bootstrap <prototype.html>`

## Notes

- If the user already has a working `process.env.OPENAI_API_KEY`, the script will use it without prompting.
- Never log or display the key after it has been provided. Treat it as a secret.
- If the user declines to provide a key, exit politely and tell them they can run `/better-ui:setup` again any time.
