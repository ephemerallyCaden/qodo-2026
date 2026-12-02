# Qodo managed tools over MCP

This is how an interactive Claude Code session, and the teammates it spawns, reach Qodo's managed tools
(Codebase Wisdom, Get Rules, review findings, Review Standards) over MCP. The `qodo` CLI keeps working
alongside it. Source: https://docs.qodo.ai/agentic-toolbox/mcp

## Why this isn't a committed `.mcp.json`

A project `.mcp.json` would reach every session in every checkout, and none of them would get the key:

- **Interactive sessions get an approval prompt** the first time they see a project server. Sessions in
  `bypassPermissions` mode with `skipDangerousModePermissionPrompt` load it without asking.
  (https://code.claude.com/docs/en/mcp, "Project scope")
- **An unset variable doesn't error.** The config still loads, `claude mcp list` warns, and the literal
  `${VAR}` text is sent. Qodo then receives `Bearer ${QODO_API_KEY}` and answers 401, so each session shows
  a failed server. (Same page, "Unset variables without a default")
- **The agent runner and the product's own agent calls are unaffected either way.** `factory/agent.ts`,
  `factory/sandbox.ts`, `factory/judge.ts` and `src/agent/exec.ts` pass `--strict-mcp-config` and
  `--setting-sources user`, so they never load a repo's `.mcp.json`.

So the server is added per user, in local scope, where only the sessions that set the key use it.

> **Warning: the key is personal, and it unlocks write tools.** Through MCP, a session using your key can
> dismiss findings, mark them implemented and write review notes, all as you, on any repository your Qodo
> account can reach. The AGENTS.md rules still apply: dismissing an `action_required` (High) finding needs the
> human's approval, recorded in JOURNAL, before any agent calls the tool. Give the key the shortest expiry
> that works, and revoke it when the session is done with it.

## Setup (once, by the human)

1. **Create a personal API key** in the Qodo portal: open the user menu at the bottom left, choose
   **API Keys**, then **Create API Key**. Name it (e.g. `commet-mcp`), pick an expiry (90 days is a
   reasonable choice; the maximum custom expiry is 365 days), click **Create**, and copy the key. It is shown
   only once. (https://docs.qodo.ai/account-management/manage-api-keys)
2. **Store it outside every repo**, in a file only you can read:
   ```sh
   (umask 077; mkdir -p ~/.config/commet && pbpaste > ~/.config/commet/qodo-api-key)   # after copying the key
   ```
3. **Add the server in local scope**, from the main checkout's root. The single quotes keep `${QODO_API_KEY}`
   literal: Claude Code expands it at connect time, so the key itself is never written to `~/.claude.json`.
   Keep the trailing slash: without it Qodo answers with a 307 redirect, which most MCP clients don't follow.
   ```sh
   claude mcp add --scope local --transport http qodo-managed-tools https://sdk.qodo.ai/v1/tools/mcp/ \
     --header 'Authorization: Bearer ${QODO_API_KEY}'
   ```
   Local scope loads the server only in this project, so it isn't offered in your other repositories.
   Teammates a session spawns get its MCP tools unless their agent definition blocks them. The
   `disallowedTools` lists in `.claude/agents/` name no MCP tools. A session started directly inside a
   `.sandboxes/<name>` worktree may count as another project. If it needs the tools, run the same command
   there.

## Use

Set the key only for the session that needs it, never in a shell profile:

```sh
QODO_API_KEY="$(cat ~/.config/commet/qodo-api-key)" claude
```

Check it: `/mcp` should show `qodo-managed-tools` with a checkmark, and `claude mcp get qodo-managed-tools`
should show the header as `${QODO_API_KEY}`, not as a value.

If it shows ✘ with a 401 although the key is valid, Claude Code may be treating the name as a credential it
never sends to remote servers. Run `claude --debug-file /tmp/claude-debug.log` and search that file for
`never expanded toward a remote server`. If the name is listed there, rename the variable, e.g. to
`COMMET_QODO_KEY`, in both the `--header` and the launch line.

## Rules

- **Never commit the key or paste it into a file in a work tree.** `.env` and `secrets/` are gitignored, but
  other sessions read this checkout.
- **Anything the session starts inherits `QODO_API_KEY`.** That includes Bash tool calls and test runs. An
  agent must never print its environment (`env`, `printenv`, `set`) in a session that has the key.
- **The runner never gets the key.** Its agent environment is an allowlist, and it ignores MCP config. Don't
  add the key to `local.json` or to the allowlist.
- **To rotate or revoke:** API Keys, find the key, revoke it. Then make a new key and overwrite the file.
- **To remove the server:** `claude mcp remove qodo-managed-tools --scope local`.
