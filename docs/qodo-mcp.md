# Qodo managed tools over MCP

This is how an interactive Claude Code session, and the teammates it spawns, reach Qodo's managed tools
(Codebase Wisdom, Get Rules, review findings, Review Standards) over MCP. The `qodo` CLI keeps working
alongside it. Source: https://docs.qodo.ai/agentic-toolbox/mcp

## Why this isn't a committed `.mcp.json`

A project `.mcp.json` would reach every session in every checkout, including the many that have no key:

- **Interactive sessions get an approval prompt** the first time they see a project server. Sessions in
  `bypassPermissions` mode with `skipDangerousModePermissionPrompt` load it without asking.
  (https://code.claude.com/docs/en/mcp, "Project scope")
- **Each session without a key would show a failed server.** Qodo answers its connection with a 401.
- **The agent runner and the product's own agent calls are unaffected either way.** `factory/agent.ts`,
  `factory/sandbox.ts`, `factory/judge.ts` and `src/agent/exec.ts` pass `--strict-mcp-config` and
  `--setting-sources user`, so they never load a repo's `.mcp.json`.

So the server is added per user, in local scope.

> **Warning: the key is personal, and it unlocks write tools.** It reaches every repository your Qodo account
> can reach. 23 of the server's 67 tools write as you: approve a PR, post comments, set labels, edit a PR
> description, run git operations, dismiss findings or mark them implemented, publish review notes, and create
> or change rules and skills. Every teammate a session spawns inherits the session's MCP tools: the
> `disallowedTools` lists in `.claude/agents/` name none, and the feature agent's Bash hook doesn't see MCP
> calls. So the guard in step 1 allows only the 44 read tools, in every session and every teammate, and it is
> installed before the server. The key never enters any session's environment (step 4). Read **Limits**
> before relying on any of this.

## Setup (once, by the human)

1. **Install the read-only guard** in your user settings, `~/.claude/settings.json`. Merge these entries into
   its existing `permissions.allow`, `permissions.deny` and `hooks.PreToolUse` lists; don't replace those
   lists. Use user settings, not `.claude/settings.local.json`: user settings load in every session in any
   folder, including a `.sandboxes/` worktree and a teammate running in its own process. A
   `settings.local.json` loads only for sessions started in the folder that holds it, and an untracked file
   never reaches a worktree. Every entry names only this server or the key files, so nothing else changes.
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
         "mcp__qodo-managed-tools__rules-update", "Read(~/.qodo/commet-mcp-*)", "Edit(~/.qodo/commet-mcp-*)",
         "Bash(*commet-mcp-*)"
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
   - **The `Read`, `Edit` and `Bash` deny rules** keep Claude's file tools, and shell commands that name the
     key files, away from the key (step 3) and its helper (step 4). A Bash rule matches command text, not
     the file, so it stops an accident, not a determined agent (see Limits).
   - **The allow rules** let `dontAsk` agents, such as the feature agent, use the 44 read tools. Deny rules
     and the hook outrank them.
   - **Where the names come from:** `qodo tools --refresh help --json` (qodo 2.7.1, 2026-12-02) lists 67
     tools, 44 READ and 23 WRITE, and `qodo read tools --json` lists the same 44 as safe for a persistent read
     allow rule. After a `qodo` update, re-run both commands. List a new tool only after checking its class.
   - **Tested 2026-12-02** with `claude -p --settings`, against stand-in servers named `qodo-managed-tools`
     that log each call and each `Authorization` header they receive:
     - In `bypassPermissions` mode, in `dontAsk` mode, and inside a spawned general-purpose subagent:
       `litegit-blame` reached the server; `brand-new-write` (in neither list) was refused by the hook; and
       `pr-review-dismiss` was absent from the tool list.
     - Over HTTP with a `headersHelper`: every request carried the helper's `Authorization` header, and
       `env | grep -c` for the canary key printed `0`. Both `cat` and `Read` of the key file were denied.
2. **Create a personal API key** in the Qodo portal: open the user menu at the bottom left, choose
   **API Keys**, then **Create API Key**. Name it (e.g. `commet-mcp`), pick an expiry (90 days is a
   reasonable choice; the maximum custom expiry is 365 days), click **Create**, and copy the key. It is shown
   only once. (https://docs.qodo.ai/account-management/manage-api-keys)
3. **Store the key in `~/.qodo`, mode 600.** The runner's sandboxes already deny reads of `~/.qodo`
   (`factory/sandbox.ts`), so the key gets the same OS-level protection as the CLI's login with no extra
   config. Never write the key into an existing file: `umask` doesn't change its mode, and the key is
   readable until a later `chmod` runs. Write it into a new file that `mktemp` creates at mode 600, then
   rename that file over the old one. The old file and its mode go away whole:
   ```sh
   tmp=$(mktemp ~/.qodo/commet-mcp-key.XXXXXX)        # a new, empty file, created at mode 600
   pbpaste > "$tmp" && mv -f "$tmp" ~/.qodo/commet-mcp-key   # after copying the key
   stat -f '%Lp' ~/.qodo/commet-mcp-key                # must print 600; if not, stop
   ```
   `qodo logout` or `qodo uninstall` may remove the file. The server then fails with a 401, so it fails
   closed; repeat this step.
4. **Add the helper, then the server in local scope.** Claude Code runs a server's `headersHelper` itself,
   when it connects and on every reconnect, and sends the helper's output as headers. The key is never put
   in the session's environment, so Bash, tests and teammates never inherit it.
   (https://code.claude.com/docs/en/mcp, "Use dynamic headers for custom authentication")
   ```sh
   cat > ~/.qodo/commet-mcp-headers.sh <<'EOF'
   #!/bin/sh
   # headersHelper for qodo-managed-tools: prints the Authorization header from the key file, or fails.
   key=$(cat "$HOME/.qodo/commet-mcp-key") || exit 1
   case $key in ''|*[!A-Za-z0-9._-]*) echo 'commet-mcp-key: missing or unexpected characters' >&2; exit 1 ;; esac
   printf '{"Authorization":"Bearer %s"}\n' "$key"
   EOF
   chmod 700 ~/.qodo/commet-mcp-headers.sh
   claude mcp add-json --scope local qodo-managed-tools \
     "{\"type\":\"http\",\"url\":\"https://sdk.qodo.ai/v1/tools/mcp/\",\"headersHelper\":\"$HOME/.qodo/commet-mcp-headers.sh\"}"
   ```
   Run the last command from the main checkout's root. `$HOME` expands there, so the stored helper path is
   absolute, as Claude Code requires.
   - **The character check keeps the output valid JSON.** If it refuses a real key, widen the set of allowed
     characters; never drop the check.
   - **Keep the URL's trailing slash.** Without it Qodo answers with a 307 redirect, which most MCP clients
     don't follow.
   - **The folder must be trusted.** For a local-scope server, Claude Code runs the helper only once you have
     accepted the trust dialog for that project folder. Until then it connects without the header, and the
     connection fails.
   - **Teammates.** A teammate a session spawns gets its MCP tools, limited by the step 1 guard to the read
     tools.
   - **Worktrees.** A session started directly inside a `.sandboxes/<name>` worktree may count as another
     project. If it needs the tools, run the `add-json` command there; the guard already covers it.

## Use

Start `claude` from the main checkout as usual; there is nothing to export. Then check:
- `/mcp` shows `qodo-managed-tools` with a checkmark. If it shows ✘ and the debug log says
  `headersHelper not run`, trust the folder. If the helper printed `commet-mcp-key: …`, redo step 3.
- `claude mcp get qodo-managed-tools` shows the helper's path and no `Authorization` value.
- The tool names `/mcp` lists match the CLI catalog (`litegit-blame`, …). If a read tool is blocked, the live
  names differ from the catalog. Fix both lists to the live names; never delete the guard. A name mismatch
  blocks reads, so it fails closed.

## Limits

- **An agent with Bash runs as you.** Any Bash-capable agent in a session can read what you can read: the key
  file, through any command that doesn't spell its name, and `~/.qodo`, where the logged-in `qodo` CLI keeps
  your login. That CLI has the same WRITE commands, such as `qodo pr-review-session dismiss` and `qodo
  codebase approve`. With either credential, `curl` can reach Qodo directly.
- **The guard covers MCP tool calls, not a determined Bash user.** Its Read and Bash rules stop accidents.
  In `bypassPermissions` mode an agent can also edit `~/.claude/settings.json` and remove the guard.
- **The hard boundary is the runner's OS sandbox.** `factory/sandbox.ts` denies `~/.qodo`, and with it this
  key file and its helper, to the runner's agent and everything that agent starts, and it allows no network
  beyond localhost. Interactive sessions and their teammates have no such boundary.

## Rules

- **Never commit the key or paste it into a file in a work tree.** `.env` and `secrets/` are gitignored, but
  other sessions read this checkout.
- **Never export the key.** Don't put a `QODO_API_KEY` in a shell profile or a launch line. The helper is the
  only path the key should take to Qodo.
- **The runner never gets the key.** Its sandboxes deny `~/.qodo`, its agent environment is an allowlist, and
  it ignores MCP config. Don't add the key to `local.json` or to the allowlist.
- **Treat any change to `~/.claude/settings.json` or the helper script as a security change.**
- **To rotate or revoke:** API Keys, find the key, revoke it. Then make a new key and redo step 3 as written,
  never writing into the old file.
- **To remove the server:** `claude mcp remove qodo-managed-tools --scope local`, then delete
  `~/.qodo/commet-mcp-key` and `~/.qodo/commet-mcp-headers.sh`.
