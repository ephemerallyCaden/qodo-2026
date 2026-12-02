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

> **Warning: the key is personal, and it unlocks write tools.** It reaches every repository your Qodo account
> can reach. 23 of the server's 67 tools write as you: approve a PR, post comments, set labels, edit a PR
> description, run git operations, dismiss findings or mark them implemented, publish review notes, and create
> or change rules and skills. Every teammate a session spawns inherits the session's MCP tools: the
> `disallowedTools` lists in `.claude/agents/` name none, and the feature agent's Bash hook doesn't see MCP
> calls. So the guard in step 1 allows only the 44 read tools, in every session and every teammate, and it is
> installed before the server. The rule that a High dismissal needs the human's approval in JOURNAL is kept by
> the guard, not by trust.

## Setup (once, by the human)

1. **Install the read-only guard** in your user settings, `~/.claude/settings.json`. Merge these entries into
   its existing `permissions.allow`, `permissions.deny` and `hooks.PreToolUse` lists; don't replace those
   lists. Use user settings, not `.claude/settings.local.json`: user settings load in every session in any
   folder, including a `.sandboxes/` worktree and a teammate running in its own process. A
   `settings.local.json` loads only for sessions started in the folder that holds it, and an untracked file
   never reaches a worktree. Every entry names this one server, so nothing else changes.
   ```json
   {
     "permissions": {
       "allow": [
         "mcp__qodo-managed-tools__cross-repo-overview", "mcp__qodo-managed-tools__cross-repo-pair",
         "mcp__qodo-managed-tools__cross-repo-relations", "mcp__qodo-managed-tools__get-pr-review-findings",
         "mcp__qodo-managed-tools__litegit-blame", "mcp__qodo-managed-tools__litegit-find",
         "mcp__qodo-managed-tools__litegit-get-change-context", "mcp__qodo-managed-tools__litegit-get-commit",
         "mcp__qodo-managed-tools__litegit-get-issue", "mcp__qodo-managed-tools__litegit-get-pr",
         "mcp__qodo-managed-tools__litegit-get-read-capabilities", "mcp__qodo-managed-tools__litegit-grep",
         "mcp__qodo-managed-tools__litegit-list-branches", "mcp__qodo-managed-tools__litegit-list-commits",
         "mcp__qodo-managed-tools__litegit-list-issues", "mcp__qodo-managed-tools__litegit-list-prs",
         "mcp__qodo-managed-tools__litegit-list-tags", "mcp__qodo-managed-tools__litegit-ls",
         "mcp__qodo-managed-tools__litegit-read-file", "mcp__qodo-managed-tools__litegit-read-review-data",
         "mcp__qodo-managed-tools__litegit-search-issues", "mcp__qodo-managed-tools__litegit-search-repos",
         "mcp__qodo-managed-tools__pull-request-by-file", "mcp__qodo-managed-tools__pull-request-details",
         "mcp__qodo-managed-tools__pull-request-patch", "mcp__qodo-managed-tools__pull-request-review-history",
         "mcp__qodo-managed-tools__pull-request-similar",
         "mcp__qodo-managed-tools__pull-request-similar-suggestions",
         "mcp__qodo-managed-tools__pull-request-stats", "mcp__qodo-managed-tools__review-notes-find-tracks",
         "mcp__qodo-managed-tools__review-notes-for-pr", "mcp__qodo-managed-tools__review-notes-get-pr",
         "mcp__qodo-managed-tools__review-notes-get-track", "mcp__qodo-managed-tools__review-notes-history",
         "mcp__qodo-managed-tools__review-notes-resolve-repository",
         "mcp__qodo-managed-tools__review-skills-discovery-status",
         "mcp__qodo-managed-tools__review-skills-get", "mcp__qodo-managed-tools__review-skills-insights",
         "mcp__qodo-managed-tools__review-skills-list",
         "mcp__qodo-managed-tools__review-skills-source-repositories", "mcp__qodo-managed-tools__rules-get",
         "mcp__qodo-managed-tools__rules-list", "mcp__qodo-managed-tools__rules-metadata",
         "mcp__qodo-managed-tools__rules-search"
       ],
       "deny": [
         "mcp__qodo-managed-tools__litegit-approve", "mcp__qodo-managed-tools__litegit-git",
         "mcp__qodo-managed-tools__litegit-post-comment",
         "mcp__qodo-managed-tools__litegit-post-inline-comment",
         "mcp__qodo-managed-tools__litegit-post-inline-comments", "mcp__qodo-managed-tools__litegit-set-labels",
         "mcp__qodo-managed-tools__litegit-update-description", "mcp__qodo-managed-tools__pr-review-dismiss",
         "mcp__qodo-managed-tools__pr-review-mark-implemented", "mcp__qodo-managed-tools__review-notes-bind-pr",
         "mcp__qodo-managed-tools__review-notes-prepare-pr", "mcp__qodo-managed-tools__review-notes-publish-pr",
         "mcp__qodo-managed-tools__review-notes-publish-track", "mcp__qodo-managed-tools__review-notes-save-pr",
         "mcp__qodo-managed-tools__review-notes-save-track", "mcp__qodo-managed-tools__review-skills-bulk",
         "mcp__qodo-managed-tools__review-skills-discover", "mcp__qodo-managed-tools__review-skills-update",
         "mcp__qodo-managed-tools__rules-bulk", "mcp__qodo-managed-tools__rules-create",
         "mcp__qodo-managed-tools__rules-set-scope", "mcp__qodo-managed-tools__rules-set-state",
         "mcp__qodo-managed-tools__rules-update"
       ]
     },
     "hooks": {
       "PreToolUse": [
         {
           "matcher": "^mcp__qodo-managed-tools__(?!(?:cross-repo-overview|cross-repo-pair|cross-repo-relations|get-pr-review-findings|litegit-blame|litegit-find|litegit-get-change-context|litegit-get-commit|litegit-get-issue|litegit-get-pr|litegit-get-read-capabilities|litegit-grep|litegit-list-branches|litegit-list-commits|litegit-list-issues|litegit-list-prs|litegit-list-tags|litegit-ls|litegit-read-file|litegit-read-review-data|litegit-search-issues|litegit-search-repos|pull-request-by-file|pull-request-details|pull-request-patch|pull-request-review-history|pull-request-similar|pull-request-similar-suggestions|pull-request-stats|review-notes-find-tracks|review-notes-for-pr|review-notes-get-pr|review-notes-get-track|review-notes-history|review-notes-resolve-repository|review-skills-discovery-status|review-skills-get|review-skills-insights|review-skills-list|review-skills-source-repositories|rules-get|rules-list|rules-metadata|rules-search)$)",
           "hooks": [{ "type": "command", "command": "echo \"qodo-managed-tools: only the read tools listed in docs/qodo-mcp.md may be called\" >&2; exit 2" }]
         }
       ]
     }
   }
   ```
   - **The hook is the allowlist.** Its matcher (a JavaScript regex) matches any `qodo-managed-tools` tool
     except the 44 read tools, and it exits 2, which blocks the call before any permission rule is
     considered. A tool Qodo adds later is blocked until someone checks it and lists it. Hooks from settings
     files also run inside subagents and in-process teammates.
     (https://code.claude.com/docs/en/hooks, "Matcher patterns" and the hooks-in-subagents paragraph;
     https://code.claude.com/docs/en/permissions, "Precedence among rules, hooks, and mods")
   - **The deny rules** name the 23 write tools. A deny rule blocks in every mode, `bypassPermissions`
     included, and a denied tool is taken out of Claude's context. Subagents run with your permission rules,
     and the deny rules hold even when hooks are off. (https://code.claude.com/docs/en/permission-modes;
     https://code.claude.com/docs/en/permissions; https://code.claude.com/docs/en/sub-agents)
   - **The allow rules** let `dontAsk` agents, such as the feature agent, use the 44 read tools. Deny rules
     and the hook outrank them.
   - **Where the names come from:** `qodo tools --refresh help --json` (qodo 2.7.1, 2026-12-02) lists 67
     tools, 44 READ and 23 WRITE, and `qodo read tools --json` lists the same 44 as safe for a persistent read
     allow rule. After a `qodo` update, re-run both commands. List a new tool only after checking its class.
   - **Tested 2026-12-02** with `claude -p --settings` this block, against a stand-in stdio server named
     `qodo-managed-tools` that logs each call it receives. In `bypassPermissions` mode, in `dontAsk` mode, and
     inside a spawned general-purpose subagent, the results matched: `litegit-blame` reached the server;
     `brand-new-write` (in neither list) was refused by the hook; and `pr-review-dismiss` was absent from the
     tool list. The server logged only `litegit-blame`.
2. **Create a personal API key** in the Qodo portal: open the user menu at the bottom left, choose
   **API Keys**, then **Create API Key**. Name it (e.g. `commet-mcp`), pick an expiry (90 days is a
   reasonable choice; the maximum custom expiry is 365 days), click **Create**, and copy the key. It is shown
   only once. (https://docs.qodo.ai/account-management/manage-api-keys)
3. **Store it outside every repo**, in a file only you can read:
   ```sh
   (umask 077; mkdir -p ~/.config/commet && pbpaste > ~/.config/commet/qodo-api-key)   # after copying the key
   ```
4. **Add the server in local scope**, from the main checkout's root. The single quotes keep `${QODO_API_KEY}`
   literal: Claude Code expands it at connect time, so the key itself is never written to `~/.claude.json`.
   Keep the trailing slash: without it Qodo answers with a 307 redirect, which most MCP clients don't follow.
   ```sh
   claude mcp add --scope local --transport http qodo-managed-tools https://sdk.qodo.ai/v1/tools/mcp/ \
     --header 'Authorization: Bearer ${QODO_API_KEY}'
   ```
   Local scope loads the server only in this project, so it isn't offered in your other repositories.
   Teammates a session spawns get its MCP tools, which the step 1 guard limits to the read tools. A session
   started directly inside a `.sandboxes/<name>` worktree may count as another project. If it needs the
   tools, run the same command there; the guard already covers it.

## Use

Set the key only for the session that needs it, never in a shell profile:

```sh
QODO_API_KEY="$(cat ~/.config/commet/qodo-api-key)" claude
```

Check it:
- `/mcp` should show `qodo-managed-tools` with a checkmark.
- `claude mcp get qodo-managed-tools` should show the header as `${QODO_API_KEY}`, not as a value.
- The tool names `/mcp` lists should match the CLI catalog (`litegit-blame`, …). If a read tool is
  blocked, the live names differ from the catalog. Fix both lists to the live names; never delete the
  guard. A name mismatch blocks reads, so it fails closed.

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
- **The guard isn't a sandbox.** In `bypassPermissions` mode an agent can still edit
  `~/.claude/settings.json` and remove the guard, so treat any change to that file as a security
  change.
- **The `qodo` CLI is a separate write path.** It uses your own login in `~/.qodo`, so `qodo
  pr-review-session dismiss` and the other WRITE commands stay reachable through Bash. This guard covers
  only MCP.
- **To rotate or revoke:** API Keys, find the key, revoke it. Then make a new key and overwrite the file.
- **To remove the server:** `claude mcp remove qodo-managed-tools --scope local`.
