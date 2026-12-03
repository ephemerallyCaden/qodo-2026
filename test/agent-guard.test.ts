// The PreToolUse guard behind the project agents' bans (.claude/hooks/agent-guard.mjs, Qodo on #150):
// feature-agent never pushes, merges or publishes; debugger writes only tests and probes; scout and
// bar-raiser never change the checkout. Each case pipes a tool call into the script, as Claude
// Code does, and checks the exit code: 2 blocks the call, 0 lets it through.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { realTempDir } from './fixtures/tmp.js';

const ROOT = resolve(import.meta.dirname, '..');
const GUARD = join(ROOT, '.claude/hooks/agent-guard.mjs');
// The guard's temp dir: its own, so a fixture repo made with tempDir() counts as an ordinary checkout.
const SCRATCH = realTempDir('commet-guard-scratch-');
// No global or system git config: a user alias must not change what a case means.
const ENV = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', TMPDIR: SCRATCH };

type Call = { tool_name: string; tool_input: Record<string, unknown>; cwd?: string };
const run = (argv: string[], call: Call | string, opts: { shell?: string; cwd?: string; env?: Record<string, string> } = {}) => {
  const input = typeof call === 'string' ? call : JSON.stringify({ hook_event_name: 'PreToolUse', cwd: opts.cwd ?? ROOT, ...call });
  const env = { ...ENV, ...opts.env };
  const r = opts.shell
    ? spawnSync('/bin/sh', ['-c', opts.shell], { input, encoding: 'utf8', env: { ...env, CLAUDE_PROJECT_DIR: ROOT } })
    : spawnSync(process.execPath, [GUARD, ...argv], { input, encoding: 'utf8', env });
  return { status: r.status, stderr: r.stderr };
};
const bash = (role: string, command: string, cwd = ROOT) => run([role], { tool_name: 'Bash', tool_input: { command }, cwd }, { cwd });
const write = (role: string, file_path: string, cwd = ROOT, tool_name = 'Write') => run([role], { tool_name, tool_input: { file_path }, cwd }, { cwd });

// Every mismatch at once, so a failing run lists each command that got the wrong answer.
const expectBlocked = (role: string, commands: string[], cwd?: string) => {
  expect(commands.map((command) => ({ command, status: bash(role, command, cwd).status }))).toEqual(commands.map((command) => ({ command, status: 2 })));
};
const expectAllowed = (role: string, commands: string[], cwd?: string) => {
  const got = commands.map((command) => { const r = bash(role, command, cwd); return { command, status: r.status, stderr: r.stderr }; });
  expect(got).toEqual(commands.map((command) => ({ command, status: 0, stderr: '' })));
};

describe('feature role: no push, PR merge/create/close or publish', () => {
  it('blocks git push however it is spelled or chained', () => {
    expectBlocked('feature', [
      'git push',
      'git push --dry-run origin HEAD',
      'git -C ../other push',
      'git -C ../a -c core.pager=cat --no-pager push origin',
      '/usr/bin/git push',
      '"git" push',
      'g\\it push',
      'GIT_TRACE=1 FOO="a b" git push',
      'env -i PATH=/usr/bin git push',
      'npm test && git push',
      'npm test; git push',
      'false || git push',
      'npm run lint\ngit push',
      'echo y | git push',
      '(cd .. && git push)',
      'echo $(git push)',
      'echo "$(git push)"',
      'echo `git push`',
      "sh -c 'git push'",
      'bash -lc "cd /tmp && git push origin HEAD"',
      'eval "git push"',
      'xargs git push < /dev/null',
      'git -c alias.p=push p',
      'cat <<EOF > /tmp/note\n$(git push)\nEOF',
    ]);
  });

  it('blocks gh PR merge/create/close, API writes and npm publish', () => {
    expectBlocked('feature', [
      'gh pr merge 150',
      'gh pr merge --help',
      'gh -R owner/repo pr create --fill',
      'gh --repo=owner/repo pr close 3',
      'gh pr reopen 3',
      'gh api -X PUT repos/o/r/pulls/150/merge',
      'gh api --method=POST repos/o/r/pulls -f title=x',
      'gh api repos/o/r/pulls -f title=x -f head=b',
      'gh api graphql -f query=mutation{x}',
      'npm publish',
      'npm --workspace x publish --dry-run',
      'npm unpublish commet',
    ]);
  });

  // Qodo r4 on #150: text handed on to git, gh or npm at run time.
  it('blocks relays into git, gh and npm: attached -c, positional args, xargs and friends', () => {
    expectBlocked('feature', [
      'git -calias.p=push p origin HEAD',
      'git --config-env=core.pager=PAGER log',
      'git --config-env core.pager=PAGER log',
      `bash -c 'git "$@"' _ push`,
      `sh -c 'git $1' _ push`,
      `zsh -c 'git $*' _ push`,
      `dash -c 'git "\${1}"' _ push`,
      `bash -c '"$0" push' git`,
      'echo push | xargs git',
      'echo merge 1 | xargs -n2 gh pr',
      'echo publish | xargs npm',
      'echo x | xargs npx y',
      'echo x | xargs curl',
      'find push -prune -exec git {} \\;',
      'find push -prune -execdir git {} +',
      'find push -prune -ok git {} \\;',
      "env -S 'git push'",
      "env --split-string='gh pr merge 1'",
      'parallel git ::: push',
      'git $(echo push)',
      'X=push; git $X',
      'gh pr $(echo merge) 1',
      '$(echo git) push',
      "printf 'git %s' push | sh",
      // Qodo r5: any shell that reads its script from stdin, whatever its operands.
      `printf 'git "$1"' | bash -s push`,
      "printf 'git push' | bash /dev/stdin",
      "printf 'git push' | (bash /dev/fd/0)",
      "bash -s push <<'EOF'\ngit \"$1\"\nEOF",
      'bash - push < /tmp/s.sh',
      "bash <<< 'git push'",
      "bash <(printf 'git push')",
      "exec < /tmp/s.sh; bash x",
      "printf 'git push' | source /dev/stdin",
      'echo y | bash scripts/check.sh',
    ]);
    expectAllowed('feature', [
      "bash -c 'npm test'",
      `sh -c 'echo "$HOME"'`,
      "git commit -m \"$(cat <<'EOF'\nfix: x\nEOF\n)\"",
      'find . -name "*.ts" | xargs grep -l TODO',
      'bash scripts/check.sh',
      "bash -c 'npm test' 2>&1 | tail -5",
      'npm run lint || npm run typecheck',
    ]);
  });

  // Qodo #93 5a246fcc: an alias from another repo's config or a config file got past the cwd lookup.
  it('runs no git alias, whichever config defines it', () => {
    const repo = realTempDir('commet-guard-alias-');
    spawnSync('git', ['init', '-q', repo], { env: ENV });
    spawnSync('git', ['-C', repo, 'config', 'alias.pu', 'push'], { env: ENV });
    spawnSync('git', ['-C', repo, 'config', 'alias.sh-pu', '!git push origin'], { env: ENV });
    spawnSync('git', ['-C', repo, 'config', 'alias.st', 'status'], { env: ENV });
    const cfg = join(repo, 'aliases.cfg');
    writeFileSync(cfg, '[alias]\n\tp = push\n');
    expectBlocked('feature', ['git pu', 'git sh-pu', 'git st'], repo);
    expectBlocked('feature', [
      `git -C ${repo} pu`,
      `cd ${repo} && git pu`,
      `git --git-dir=${repo}/.git pu`,
      `GIT_DIR=${repo}/.git git pu`,
      `GIT_CONFIG_GLOBAL=${cfg} git p`,
      `git -c include.path=${cfg} p`,
      // Qodo #237 a38f1efe: behind a wrapper the guard doesn't know.
      `setsid git -C ${repo} pu`,
      `script -q /dev/null git -C ${repo} pu`,
      'setsid gh m 150',
    ]);
    expectAllowed('feature', [`git -C ${repo} status`, `cd ${repo} && git log -1`, 'git status', 'echo git st', 'grep -rn git src']);
  });

  // Qodo #93 c97354aa: send-pack is git's lower-level push.
  it('blocks the other ways git updates a remote', () => {
    expectBlocked('feature', [
      'git send-pack ../other.git HEAD:refs/heads/main',
      'git send-pack git@github.com:o/r.git HEAD:refs/heads/main',
      'git -C ../x send-pack origin main',
      'git http-push https://example.com/r.git main',
    ]);
  });

  // Qodo #93 cc0ae30a: branches live in the shared .git, so moving main here moves the human's main.
  it('blocks moving, overwriting or deleting a branch', () => {
    expectBlocked('feature', [
      'git update-ref refs/heads/main HEAD',
      'git update-ref -d refs/heads/main',
      'git update-ref --stdin < /tmp/refs',
      'git -C ../x update-ref refs/heads/main HEAD',
      'git symbolic-ref refs/heads/main refs/heads/x',
      'git symbolic-ref -d HEAD',
      'git branch -f main HEAD',
      'git branch --force main HEAD',
      'git branch --forc main HEAD',
      'git branch -fv main HEAD',
      'git branch -M x main',
      'git branch -m main old',
      'git branch --move main old',
      'git branch -C x main',
      'git branch -D main',
      'git branch -d main',
      'git branch --delete main',
      'git branch -dr origin/main',
      'git checkout -B main',
      'git switch -C main HEAD',
      'git switch --force-create main',
      'git switch --force-c main',
      'git worktree add -B main ../x',
      'git fetch origin main:main',
      'git fetch origin +main:main',
      'git fetch . HEAD:main',
      'git pull origin main:main',
      // Qodo #237 112373e5, e77708f7: a destination from --refmap, from the refspecs --stdin reads, or from config.
      'git fetch --refmap=+refs/heads/main:refs/heads/main origin main',
      'git fetch --refmap +refs/heads/*:refs/heads/* origin main',
      "printf 'HEAD:refs/heads/main\\n' | git fetch --stdin .",
      'git fetch --stdin . < /tmp/refspecs',
      'git -c remote.origin.fetch=+refs/heads/*:refs/heads/* fetch origin',
    ]);
    expectAllowed('feature', [
      'git branch',
      'git branch --list "feature/*"',
      'git branch -a -vv --contains HEAD',
      'git branch --sort=-committerdate',
      'git branch --show-current',
      'git branch new-topic',
      'git checkout -b new-topic',
      'git checkout -- src/cli.ts',
      'git switch -c new-topic',
      'git switch --force new-topic',
      'git symbolic-ref --short HEAD',
      'git fetch origin',
      'git fetch origin session/week1',
      'git fetch https://github.com/o/r main',
      'git fetch git@github.com:o/r.git main',
      'git fetch github.com:o/r.git main', // Qodo #237 dec489fd: an scp-like URL without a user
      'git fetch --depth 1 origin main',
      'git pull --rebase origin session/week1',
      'git commit -m "fix: x" -- src/cli.ts',
    ]);
  });

  // Qodo #93 a0c387f1, fd60f5e5, bce2a465: the gh denylist missed `pr --repo o/r merge`, issue writes and aliases.
  it('runs gh only from the read-only gh list, past -R/--repo', () => {
    expectBlocked('feature', [
      'gh pr --repo o/r merge 1',
      'gh pr -R o/r merge 1',
      'gh pr --repo=o/r merge 1',
      'gh pr -Ro/r merge 1',
      'gh -R o/r pr merge 1',
      'gh issue close 1',
      'gh issue comment 1 -b x',
      'gh issue edit 1 --add-label x',
      "gh alias set m 'pr merge'",
      'gh m 150',
      'gh repo delete o/r --yes',
      'gh secret set X',
      'gh pr review 150 --approve',
      'gh api -iXPUT repos/o/r/pulls/1/merge',
      'gh api -X GET search/issues -f q=x',
      'gh api $ENDPOINT',
      'script -q /dev/null gh pr merge 1',
      'script -q /dev/null gh -R o/r issue close 1',
    ]);
    expectAllowed('feature', [
      'gh pr view 150 --json title',
      'gh -R o/r pr view 1',
      'gh pr -R o/r view 1 --comments',
      'gh pr view 1 --repo o/r',
      'gh pr checks 150 --watch',
      'gh pr diff 150 --name-only',
      'gh pr view $PR --json headRefOid -q .headRefOid',
      'gh issue view 3 --comments',
      'gh run view 1 --log-failed',
      "gh api 'search/issues?q=x'",
      "gh api graphql -f query='query { viewer { login } }'",
      'grep -rn gh src',
      'which gh',
      'npx vitest run test/agent-guard.test.ts -t gh',
    ]);
  });

  // Qodo #93 8cc5f722: npm runs any unique prefix of a command.
  it('blocks npm publish however it is abbreviated', () => {
    expectBlocked('feature', [
      'npm pu', 'npm pub', 'npm publi --dry-run', 'npm unp commet', 'npm unpub commet', 'npm --workspace x pub', 'npm -w x pub',
      'npm -- pub', 'pnpm pub', 'yarn publi', 'yarn workspace x publish', 'yarn npm publish',
    ]);
    // Qodo #237 6481a3ed: a prefix counts only as npm's own command, not as a script's name or argument.
    expectAllowed('feature', ['npm un lodash', 'npm run build', 'npm ci', 'npm test', 'npm run pub', 'npm test -- pub', 'npm run-script pu']);
  });

  it('lets ordinary work through, including text that only mentions a push', () => {
    expectAllowed('feature', [
      'git status',
      'git add test/agent-guard.test.ts && git commit -m "fix: never git push from a sandbox"',
      'git stash push -m wip',
      'git log --grep push',
      'git merge-base HEAD origin/main',
      'grep -n "git push" AGENTS.md',
      'npx vitest run test/agent-guard.test.ts > /tmp/out.txt 2>&1',
      'npm run typecheck && npm run lint',
      'gh pr view 150 --json title',
      'gh api repos/o/r/pulls/150/comments',
      'cat <<EOF > /tmp/note\ngit push\nEOF',
    ]);
  });

  // Since 5a246fcc a verb must be one of git's own commands: the ones agents use, with the options before them.
  it('runs the git commands agents use, with -C, -c and --no-pager', () => {
    const repo = realTempDir('commet-guard-verbs-');
    spawnSync('git', ['init', '-q', repo], { env: ENV });
    expectAllowed('feature', [
      `git -C ${repo} status`,
      'git -c color.ui=never log --oneline -5',
      'git --no-pager diff --cached',
      'git --no-optional-locks status --porcelain',
      'git show HEAD --stat',
      'git diff origin/session/week1...HEAD -- src',
      'git blame -L 1,20 src/cli.ts',
      'git grep -n featureGit',
      'git ls-files test',
      'git rev-parse --abbrev-ref HEAD',
      'git add src/cli.ts test/cli.test.ts',
      'git commit -m "fix: x"',
      'git commit --amend --no-edit',
      'git restore --staged src/cli.ts',
      'git rm --cached x.log',
      'git mv a.ts b.ts',
      'git reset --soft HEAD~1',
      'git rebase origin/session/week1',
      'git cherry-pick abc123',
      'git stash list',
      'git config --get user.email',
      'git worktree list',
      'git help commit',
    ]);
  });
});

// Qodo round 3 on #150: each of these got past the denylist guard on fe69af7.
const R3 = [
  "curl -s -o /dev/null -w '%output{src/file}%{http_code}' https://example.com",
  "tar -tf /tmp/a.tar --checkpoint=1 --checkpoint-action='exec=touch src/file'",
  "sed --in 's/x/y/' src/cli.ts",
  'sort --o=src/cli.ts test/input',
];

describe('feature role: no Edit or Write to governance files (#328, Qodo 173fe859)', () => {
  // A checkout with a worktree in .sandboxes/, in the guard's temp dir (a checkout there is still one).
  const repo = join(SCRATCH, 'gov-repo');
  const sandbox = join(repo, '.sandboxes/s');
  const home = join(SCRATCH, 'gov-home');
  spawnSync('git', ['init', '-q', repo], { env: ENV });
  for (const d of ['src', 'docs', 'test', '.github/workflows', 'sandboxes-x']) mkdirSync(join(repo, d), { recursive: true });
  mkdirSync(join(sandbox, 'src'), { recursive: true });
  writeFileSync(join(sandbox, '.git'), `gitdir: ${join(repo, '.git/worktrees/s')}\n`);
  writeFileSync(join(repo, 'AGENTS.md'), '# rules\n');
  symlinkSync(join(repo, 'AGENTS.md'), join(repo, 'docs/rules.md'));
  symlinkSync(join(repo, '.github'), join(repo, 'test/ghlink'));
  mkdirSync(join(home, '.claude'), { recursive: true });
  const as = (path: string, tool = 'Write', cwd = repo) => run(['feature'], { tool_name: tool, tool_input: { file_path: path }, cwd }, { cwd, env: { HOME: home } });
  const statuses = (paths: string[]) => paths.flatMap((path) => ['Write', 'Edit', 'MultiEdit'].map((tool) => ({ path, tool, status: as(path, tool).status })));

  it('blocks the lead\'s files in any checkout and the user\'s Claude config, by any path', () => {
    const blocked = [
      ...['AGENTS.md', 'CLAUDE.md', 'CLAUDE.local.md', 'CONSTITUTION.md', 'JOURNAL.md', 'REVIEW.md', '.pr_agent.toml', '.mcp.json', 'claude.md', 'Agents.md']
        .map((f) => join(repo, f)),
      join(repo, '.claude/agents/feature-agent.md'), join(repo, '.claude/hooks/agent-guard.mjs'), join(repo, '.claude/settings.json'),
      join(repo, '.claude/skills/visual-proof/SKILL.md'), join(repo, '.github/workflows/ci.yml'), join(repo, '.git/config'), join(repo, '.git/hooks/pre-push'),
      // Instruction files an agent reads in any folder, and the same files reached another way.
      join(repo, 'src/CLAUDE.md'), join(repo, 'docs/AGENTS.md'), join(repo, 'docs/../AGENTS.md'), join(repo, 'docs/rules.md'), join(repo, 'test/ghlink/workflows/ci.yml'),
      'AGENTS.md', '.claude/agents/x.md', join(sandbox, 'AGENTS.md'), join(sandbox, '.claude/settings.json'),
      join(home, '.claude/settings.json'), join(home, '.claude/agents/x.md'), join(home, '.claude/CLAUDE.md'), join(home, '.claude/hooks/h.sh'),
      // The same config in another case: one file on a case-blind volume (macOS), so blocked everywhere (Qodo e37f8c68).
      join(home, '.CLAUDE/settings.json'), join(home, '.Claude/agents/x.md'),
    ];
    expect(statuses(blocked)).toEqual(blocked.flatMap((path) => ['Write', 'Edit', 'MultiEdit'].map((tool) => ({ path, tool, status: 2 }))));
    expect(as(join(repo, 'AGENTS.md')).stderr).toContain('feature-agent never edits governance files (AGENTS.md)');
  });

  it('lets code, tests, docs, skill code and temp files through', () => {
    const allowed = [
      join(repo, 'src/cli.ts'), join(repo, 'test/x.test.ts'), join(repo, 'docs/features/x.md'), join(repo, 'README.md'), join(repo, 'sandboxes-x/AGENTS.txt'),
      join(repo, '.claude/skills/visual-proof/scenes/new.ts'), join(repo, '.claude/skills/visual-proof/scripts/privacy.ts'), join(sandbox, 'src/x.ts'),
      'src/y.ts', join(SCRATCH, 'notes.md'), join(home, '.claude/projects/-x/notes.md'),
    ];
    expect(statuses(allowed)).toEqual(allowed.flatMap((path) => ['Write', 'Edit', 'MultiEdit'].map((tool) => ({ path, tool, status: 0 }))));
  });

  it('blocks a call it cannot place', () => {
    expect(run(['feature'], { tool_name: 'Write', tool_input: {} }).status).toBe(2);
    expect(as('$HOME/.claude/settings.json').status).toBe(2);
  });
});

describe('readonly role (scout, bar-raiser): never changes the checkout', () => {
  it('blocks mutating git verbs, aliases and unknown verbs', () => {
    expectBlocked('readonly', [
      'git checkout main',
      'git switch -c x',
      'git merge origin/main',
      'git rebase -i HEAD~2',
      'git reset --hard',
      'git commit -m x',
      'git push',
      'git stash',
      'git stash pop',
      'git restore src/cli.ts',
      'git clean -fd',
      'git cherry-pick abc',
      'git branch -D old',
      'git branch newbranch',
      'git tag v1',
      'git tag -d v1',
      'git worktree add ../x',
      'git config user.name x',
      'git fetch origin main:main',
      'git co main',
      'git clone https://github.com/o/r',
      `git clone https://github.com/o/r ${join(SCRATCH, 'r')}`,
      'git fetch origin',
      'git fetch',
      'git reflog drop --all',
      'git reflog expire --all',
      'git reflog delete HEAD@{1}',
      'cd .. && git checkout main',
      'git -C ../x reset --hard',
      'git status; git checkout -- src',
      "bash -c 'git switch main'",
    ]);
  });

  it('blocks gh writes', () => {
    expectBlocked('readonly', [
      'gh pr checkout 150',
      'gh pr comment 150 -b x',
      'gh pr review 150 --approve',
      'gh pr merge 150',
      'gh issue create -t x',
      'gh issue close 3',
      'gh issue comment 3 -b x',
      'gh api -X DELETE repos/o/r/issues/comments/1',
      'gh api repos/o/r/issues -f title=x',
      'gh run rerun 1',
    ]);
  });

  it('blocks shell writes outside a temp dir', () => {
    expectBlocked('readonly', [
      'echo x > src/a.ts',
      'cat a >> notes.md',
      'echo x &> out.log',
      'echo x >| out.log',
      'echo x > "$OUT"',
      'echo x | tee out.txt',
      'rm -rf src',
      'mv a.ts b.ts',
      'cp src/a.ts src/b.ts',
      'touch new.ts',
      "sed -i '' s/a/b/ src/a.ts",
      'echo x > /tmp/../' + ROOT.slice(1) + '/x.ts',
    ]);
  });

  it('lets reading, temp-dir output and fd redirection through', () => {
    expectAllowed('readonly', [
      'git status',
      'git diff origin/main...HEAD -- src',
      'git log --oneline -5',
      'git show HEAD:src/cli.ts',
      'git blame -L 1,20 src/cli.ts',
      'git branch',
      'git branch -a --contains abc',
      'git branch --list "feature/*"',
      'git worktree list',
      'git -C ../x log',
      'git --no-pager log -1 --format=%H',
      'git rev-parse --path-format=absolute --git-common-dir',
      'gh pr view 150 --comments',
      'gh pr diff 150',
      'gh pr checks 150',
      'gh issue list',
      'gh run view 1 --log-failed',
      'gh api repos/o/r/pulls/150/comments',
      "gh api -H 'Accept: application/vnd.github.raw' 'search/issues?q=x'",
      "gh api graphql -f query='query { viewer { login } }'",
      'gh pr view 150 --json headRefOid -q .headRefOid',
      'qodo read pr-review-session findings --pr-url https://github.com/o/r/pull/150 --extended',
      'qodo review status abc --json',
      'ls 2>/dev/null',
      'git log -5 2>&1 | tail -5',
      "rg -n --glob '*.ts' 'git push' src | head -20",
      'jq -r --arg n x \'.[] | select(.name == $n)\' package.json',
      'wc -l src/cli.ts && cut -d: -f1 /dev/null | uniq -c',
      'echo x > "$TMPDIR/x"',
      `echo x > ${join(SCRATCH, 'x')}`,
      'grep -rn "git checkout" .claude/agents',
      "sed -n '1,20p' src/cli.ts",
      'sort -u a.txt',
      'git log --oneline --orderfile=x',
      "cat <<'EOF' > /tmp/q.txt\n$(not run)\nEOF",
    ]);
  });

  it('runs nothing off the list: programs, git and gh verbs, options, abbreviations', () => {
    expectBlocked('readonly', [
      'curl -s https://example.com',
      "find . -name '*.ts'",
      'npx vitest run test/x.test.ts',
      'npm test',
      'node -e 1',
      'python3 -c 1',
      'awk 1 src/cli.ts',
      'xargs cat < /dev/null',
      'git stash list',
      'git config --get user.name',
      'git remote -v',
      'git log --out=src/x',
      'git log --outp src/x',
      'git diff --ext-diff',
      'git grep --open x',
      'git --git-dir=.git log',
      'rg --pre=sh x src',
      'rg --pr sh x src',
      'rg -z x src',
      'sort --out=src/x a',
      'sort -T src a',
      "sed -n '1w src/x' src/cli.ts",
      "sed -n '1,5p;w src/x' src/cli.ts",
      'uniq a.txt src/x',
      'diff -l a b',
      'gh pr view 150 --web',
      'gh run download 1',
      "gh api -H 'X-HTTP-Method-Override: POST' repos/o/r/issues",
      'gh api --method GET search/issues -f q=x',
      'gh api repos/o/r/issues --input /tmp/x',
      "gh api graphql -f query='mutation { x }'",
      'gh api graphql -F query=@/tmp/q.graphql',
      'qodo review start',
    ]);
  });

  it('refuses words only known at run time, which could turn into options', () => {
    expectBlocked('readonly', [
      'git log $(cat /tmp/opts)',
      'git log "$(cat /tmp/opts)"',
      'git log `cat /tmp/opts`',
      'rg x $OPTS',
      'rg "$X" src',
      "rg x $'\\x2d-pre=sh'",
      'rg x *',
      'rg x ?pre=sh',
      'rg x {,-}-pre=sh',
      'rg x ""{,-}-pre=sh',
      'cat <<EOF\n$(rm -rf src)\nEOF',
      'OPT=--pre=sh rg x',
      'cd src && echo x > rel.txt',
    ]);
  });

  it('runs no file-writing command, even into a temp dir (a redirect is the one way out)', () => {
    expectBlocked('readonly', [
      'cp src/a.ts /tmp/a.ts',
      'tee /tmp/x',
      'mkdir -p /tmp/x',
      'touch /tmp/x',
      'rm /tmp/x',
      'ln -s a /tmp/b',
      'dd if=a of=/tmp/b',
      'rsync -a src/ /tmp/b',
      'install a /tmp/b',
      "sed -i '' s/a/b/ /tmp/x",
      'perl -pi -e s/a/b/ /tmp/x',
      'sort -o /tmp/x a',
      'curl -o /tmp/x https://example.com',
      'curl -sO https://example.com/x',
      'wget https://example.com',
      'find . -name x -delete',
      'tar -xf a.tar',
      'patch -p1 < /tmp/a.diff',
    ]);
  });

  it('rejects git options and settings that write a file or run a program', () => {
    expectBlocked('readonly', [
      'git show --output=src/cli.ts HEAD',
      'git diff --output src/cli.ts',
      'git log -p --output=/tmp/x',
      'git grep -Ocat x',
      'git grep --open-files-in-pager=vim x',
      'git -c core.pager=cat log',
      "git -c 'core.pager=tee src/x' log",
      "PAGER='rm -rf src' git log",
      "GIT_CONFIG_PARAMETERS=\"'core.pager=cat'\" git log",
    ]);
    expectBlocked('feature', [
      "git -c core.pager='git push' log",
      "GIT_CONFIG_PARAMETERS=\"'alias.p=push'\" git p",
      'GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=alias.p GIT_CONFIG_VALUE_0=push git p',
    ]);
  });

  it('runs only listed programs and options (Qodo r3)', () => {
    expectBlocked('readonly', R3);
  });

  it('treats a checkout in a temp dir as a checkout: no redirect into it', () => {
    const clone = join(SCRATCH, 'clone');
    mkdirSync(join(clone, '.git'), { recursive: true });
    expectBlocked('readonly', [`git -C ${clone} log > ${join(clone, 'log.txt')}`]);
    expectAllowed('readonly', [`git -C ${clone} log > ${join(SCRATCH, 'log.txt')}`]);
  });
});

describe('debugger role: writes only under test/ (probes in test/probes/) or a temp dir', () => {
  // Inside the guard's own temp dir on purpose: a checkout in a temp dir is still a checkout, on
  // Linux (/tmp) as on macOS (/var/folders). CI on Linux failed when only macOS put it outside.
  const repo = join(SCRATCH, 'repo');
  spawnSync('git', ['init', '-q', repo], { env: ENV });
  mkdirSync(join(repo, 'test/probes'), { recursive: true });
  mkdirSync(join(repo, 'src'));
  symlinkSync(join(repo, 'src'), join(repo, 'test/srclink'));
  const outside = SCRATCH;

  it('blocks Edit/Write to app code, by any path', () => {
    for (const path of [
      join(repo, 'src/cli.ts'),
      join(repo, 'test/../src/cli.ts'),
      join(repo, 'test/srclink/cli.ts'),
      join(repo, 'web/src/view.ts'),
      join(repo, '.claude/agents/debugger.md'),
      join(repo, 'testing.ts'),
      'src/cli.ts',
      '/etc/commet-guard-probe',
    ]) {
      for (const tool of ['Write', 'Edit']) expect({ path, tool, status: write('debugger', path, repo, tool).status }).toEqual({ path, tool, status: 2 });
    }
  });

  it('lets tests, probes and temp files through', () => {
    for (const path of [join(repo, 'test/x.test.ts'), join(repo, 'test/probes/p.mjs'), 'test/y.test.ts', join(outside, 'probe.mjs')]) {
      for (const tool of ['Write', 'Edit']) expect({ path, tool, status: write('debugger', path, repo, tool).status }).toEqual({ path, tool, status: 0 });
    }
  });

  it('runs only listed programs and options (Qodo r3)', () => {
    expectBlocked('debugger', R3, repo);
  });

  it('applies the same rule to redirects', () => {
    expectBlocked('debugger', ['echo x > src/cli.ts', 'echo x > test/srclink/cli.ts', 'cd src && echo x > ../test/x.ts'], repo);
    expectAllowed('debugger', ['echo x > test/x.ts', `echo x > ${join(SCRATCH, 'probe.txt')}`], repo);
  });

  it('runs no other writer, even on test paths', () => {
    expectBlocked('debugger', [
      "sed -i 's/a/b/' src/cli.ts /tmp/safe",
      "sed -i '' s/a/b/ test/x.ts src/cli.ts",
      'sed -i.bak -e s/a/b/ test/x.ts src/cli.ts',
      'sed --in-place -e s/a/b/ src/cli.ts test/x.ts',
      'perl -pi -e s/a/b/ test/x.ts src/cli.ts',
      'cp -t src /tmp/x',
      'cp --target-directory=src /tmp/x',
      'cp --target-directory src /tmp/x',
      'cp -rt src /tmp/x',
      'ln -t src /tmp/x',
      'mv -t src test/a',
      'install -d test/x src/y',
      'rsync -a /tmp/x/ test/x/',
      'tar -xf /tmp/a.tar',
      'patch -p1 < /tmp/a.diff',
    ], repo);
    expectBlocked('debugger', [
      "sed -i '' s/a/b/ test/x.ts",
      'cp src/cli.ts test/fixtures/cli.ts',
      'mkdir -p test/probes/x',
      'git checkout abc123',
      'git stash',
    ], repo);
  });

  it('runs tests, probes and the locked full run, and nothing else that runs code', () => {
    expectAllowed('debugger', [
      "cat > test/probes/p.mjs <<'EOF'\nconsole.log(`${1}`)\nEOF",
      'node test/probes/p.mjs --flag x',
      'npx vitest run test/x.test.ts -t "a case"',
      'npm run typecheck && npm run lint',
      'lockf -k /tmp/commet-fullsuite.lock npm test > /tmp/full.log 2>&1',
    ], repo);
    expectBlocked('debugger', [
      'cat > test/probes/p.mjs <<EOF\nconsole.log(`${1}`)\nEOF',
      'node -e 1',
      'node src/cli.js',
      'node test/x.mjs',
      `node ${join(SCRATCH, 'probe.mjs')}`,
      'npm test',
      'npm run build',
      'npx tsx test/probes/p.ts',
      'npx vitest run --outputFile=src/x.json',
      'npx vitest run --coverage',
      'lockf -k /tmp/commet-fullsuite.lock sh -c "git push"',
    ], repo);
  });

  it('stages and commits only test paths', () => {
    expectAllowed('debugger', ['git add test/x.test.ts test/probes && git commit -m "test: repro"', 'git add -- test/y.ts'], repo);
    expectBlocked('debugger', [
      'git add src/cli.ts',
      'git add test/../src/cli.ts',
      'git add test/srclink/cli.ts',
      'git add -A',
      'git add .',
      "git add ':/src'",
      'git commit -am x',
      'git commit -m x src/cli.ts',
      'git commit --amend -m x',
      'git -C /tmp add test/x',
      'cd test && git commit -m x',
    ], repo);
    writeFileSync(join(repo, 'src/a.ts'), 'x\n');
    spawnSync('git', ['-C', repo, 'add', 'src/a.ts'], { env: ENV });
    expectBlocked('debugger', ['git commit -m "test: repro"'], repo);
  });
});

describe('the guard fails closed', () => {
  it('blocks on unreadable input or an unknown role', () => {
    expect(run(['feature'], 'not json').status).toBe(2);
    expect(bash('nobody', 'git status').status).toBe(2);
  });

  it('ignores tools it does not guard', () => {
    expect(run(['feature'], { tool_name: 'Read', tool_input: { file_path: '/etc/hosts' } }).status).toBe(0);
  });
});

// The wiring: each definition's PreToolUse hook commands, run the way Claude Code runs them
// (`sh -c`, CLAUDE_PROJECT_DIR set, the call on stdin).
const hooksOf = (agent: string) => {
  const text = readFileSync(join(ROOT, '.claude/agents', `${agent}.md`), 'utf8');
  const front = text.split(/^---$/m)[1] ?? '';
  const hooks: { matcher: string; command: string }[] = [];
  let matcher = '';
  for (const line of front.split('\n')) {
    const m = /^\s*- matcher: "(.+)"$/.exec(line);
    if (m?.[1]) matcher = m[1];
    const c = /^\s*command: '(.+)'$/.exec(line);
    if (c?.[1]) hooks.push({ matcher, command: c[1] });
  }
  return hooks;
};
const hookStatus = (agent: string, tool: string, tool_input: Record<string, unknown>) => {
  const hits = hooksOf(agent).filter((h) => new RegExp(`^(${h.matcher})$`).test(tool));
  if (hits.length === 0) return 0;
  return Math.max(...hits.map((h) => run([], { tool_name: tool, tool_input }, { shell: h.command }).status ?? 1));
};

describe('agent definitions wire the guard', () => {
  it('feature-agent blocks push, PR merge and publish', () => {
    expect(hookStatus('feature-agent', 'Bash', { command: 'git push --dry-run' })).toBe(2);
    expect(hookStatus('feature-agent', 'Bash', { command: 'gh pr merge --help' })).toBe(2);
    expect(hookStatus('feature-agent', 'Bash', { command: 'npm publish' })).toBe(2);
    expect(hookStatus('feature-agent', 'Bash', { command: 'git status' })).toBe(0);
  });

  // Needs feature-agent.md's PreToolUse matcher to take the file tools too ("Bash|Edit|MultiEdit|Write"): that file is
  // the other lead's (#328). Until then the guard's check above never runs for a feature agent's Edit or Write.
  it.fails('feature-agent blocks Edit and Write to governance files (#328)', () => {
    for (const tool of ['Write', 'Edit']) {
      expect(hookStatus('feature-agent', tool, { file_path: join(ROOT, 'AGENTS.md') })).toBe(2);
      expect(hookStatus('feature-agent', tool, { file_path: join(ROOT, 'src/cli.ts') })).toBe(0);
    }
  });

  it('debugger blocks app-code writes', () => {
    for (const tool of ['Write', 'Edit']) {
      expect(hookStatus('debugger', tool, { file_path: join(ROOT, 'src/cli.ts') })).toBe(2);
      expect(hookStatus('debugger', tool, { file_path: join(ROOT, 'test/probes/p.mjs') })).toBe(0);
    }
    expect(hookStatus('debugger', 'Bash', { command: 'echo x > src/cli.ts' })).toBe(2);
  });

  it('scout and bar-raiser block checkout changes', () => {
    for (const agent of ['scout', 'bar-raiser']) {
      expect(hookStatus(agent, 'Bash', { command: 'git checkout main' })).toBe(2);
      expect(hookStatus(agent, 'Bash', { command: 'echo x > src/cli.ts' })).toBe(2);
      expect(hookStatus(agent, 'Bash', { command: 'git log -1' })).toBe(0);
    }
  });

  it('a missing guard script blocks instead of letting the call through', () => {
    const [hook] = hooksOf('feature-agent');
    expect(hook).toBeDefined();
    const r = spawnSync('/bin/sh', ['-c', hook?.command ?? 'exit 0'], {
      input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git status' } }),
      encoding: 'utf8',
      env: { ...ENV, CLAUDE_PROJECT_DIR: join(tmpdir(), 'commet-no-such-project') },
    });
    expect(r.status).toBe(2);
  });

  it('debugger allows the locked full run AGENTS.md "Testing" allows for a reproduction', () => {
    const text = readFileSync(join(ROOT, '.claude/agents/debugger.md'), 'utf8');
    expect(readFileSync(join(ROOT, 'AGENTS.md'), 'utf8')).toContain('lockf -k /tmp/commet-fullsuite.lock npm test');
    expect(text).toContain('lockf -k /tmp/commet-fullsuite.lock npm test');
    expect(text).not.toMatch(/no full suite/i);
  });
});
