// factory/guard.ts's git side is an allowlist of the exact calls factory/ makes (#246): a denylist
// of subcommands let `fetch . HEAD:main`, `fetch --refmap=…` and `worktree add -B main` through.
import { describe, expect, it } from 'vitest';
import { assertGitAllowed, guarded, GuardError } from '../../factory/guard.js';

const sha = 'a'.repeat(40);
const head = 'b'.repeat(40);

describe('the git guard is an allowlist of the runner\'s own calls (#246)', () => {
  it.each([
    // The Day 19 probes.
    ['fetch . HEAD:main', ['fetch', '.', 'HEAD:main']],
    ['fetch --refmap', ['fetch', '--refmap=+refs/heads/*:refs/heads/*', 'origin', 'session/week1']],
    ['worktree add -B main', ['worktree', 'add', '-B', 'main', '/r/.sandboxes/agent-24', sha]],
    // Their siblings: a refspec, another remote or branch, a flag that runs a command or writes a file.
    ['fetch into a local branch', ['fetch', 'origin', 'session/week1:refs/heads/main']],
    ['fetch main', ['fetch', 'origin', 'main']],
    ['fetch --upload-pack', ['fetch', '--upload-pack=touch /tmp/pwned', 'origin', 'session/week1']],
    ['fetch another remote', ['fetch', 'https://example.com/r.git', 'session/week1']],
    ['worktree add -b main', ['worktree', 'add', '--no-track', '-b', 'main', '/r/.sandboxes/agent-24', sha]],
    ['worktree add outside .sandboxes', ['worktree', 'add', '--no-track', '-b', 'agent/24-x', '/tmp/elsewhere', sha]],
    ['worktree add --force', ['worktree', 'add', '--force', '--no-track', '-b', 'agent/24-x', '/r/.sandboxes/agent-24', sha]],
    ['worktree add from a branch name', ['worktree', 'add', '--no-track', '-b', 'agent/24-x', '/r/.sandboxes/agent-24', 'main']],
    ['worktree remove', ['worktree', 'remove', '/r/.sandboxes/agent-24']],
    ['ls-remote --upload-pack', ['ls-remote', '--upload-pack=touch /tmp/pwned', '--heads', 'origin', 'refs/heads/agent/24-x*']],
    ['ls-remote another pattern', ['ls-remote', '--heads', 'origin', 'refs/heads/*']],
    ['diff --output', ['diff', '--name-only', '-z', '--no-renames', '--output=/tmp/x', `${sha}...HEAD`]],
    // #420: a path list one a line (C-quoted) or with rename detection is no longer a call the runner makes.
    ['diff --name-only without -z', ['diff', '--name-only', `${sha}...HEAD`]],
    ['diff -z with rename detection', ['diff', '--name-only', '-z', `${sha}...HEAD`]],
    ['status --porcelain without -z', ['status', '--porcelain', '--ignore-submodules=all']],
    ['diff of another range', ['diff', '--name-only', 'main...HEAD']],
    ['log -p', ['log', '--reverse', '--format=%s', '-p', `${sha}..HEAD`]],
    ['rev-parse --git-path', ['rev-parse', '--git-path', 'hooks']],
    ['rev-parse of a branch', ['rev-parse', 'origin/main^{commit}']],
    ['status with untracked files', ['status', '--porcelain']],
    ['merge-base of a branch name', ['merge-base', '--is-ancestor', 'main', 'HEAD']],
    ['remote set-url', ['remote', 'set-url', 'origin', 'x']],
    ['remote get-url --push', ['remote', 'get-url', '--push', 'origin']],
    ['a leading option', ['-c', 'core.fsmonitor=touch /tmp/pwned', 'status', '--porcelain', '--ignore-submodules=all']],
    ['update-ref', ['update-ref', 'refs/heads/main', sha]],
    ['branch -f', ['branch', '-f', 'main', sha]],
    ['an empty call', []],
  ])('refuses %s', (_, args) => {
    expect(() => assertGitAllowed(args)).toThrow(GuardError);
  });

  // Copied from each call site in factory/, with the runner's values filled in.
  it.each([
    ['cli: the git common dir', ['rev-parse', '--path-format=absolute', '--git-common-dir']],
    ['cli: the GitHub slug', ['remote', 'get-url', 'origin']],
    ['runner work: fetch the base', ['fetch', 'origin', 'session/week1']],
    ['runner work: the fetched base', ['rev-parse', 'origin/session/week1^{commit}']],
    ['runner work: the worktree', ['worktree', 'add', '--no-track', '-b', 'agent/24-scan-windowcommits', '/Users/me/My Repo/.sandboxes/agent-24', sha]],
    ['runner work: a later run\'s worktree', ['worktree', 'add', '--no-track', '-b', 'agent/24-scan-windowcommits-2', '/r/.sandboxes/agent-24-2', sha]],
    ['runner work: its git dir', ['rev-parse', '--absolute-git-dir']],
    ['runner chooseBranch: remote names', ['ls-remote', '--heads', 'origin', 'refs/heads/agent/24-scan-windowcommits*']],
    ['runner chooseBranch: a local name', ['rev-parse', '--verify', '--quiet', 'refs/heads/agent/24-scan-windowcommits-3']],
    ['runner verifyAndPush: the push', ['push', 'origin', `${head}:refs/heads/agent/24-scan-windowcommits`]],
    ['runner verify: commits ahead', ['rev-list', '--count', `${sha}..HEAD`]],
    ['runner verify: pushed history kept', ['merge-base', '--is-ancestor', head, 'HEAD']],
    ['runner verify: changed paths', ['diff', '--name-only', '-z', '--no-renames', `${sha}...HEAD`]],
    ['runner verify: uncommitted changes', ['status', '--porcelain', '-z', '--ignore-submodules=all']],
    ['runner openPr: commit subjects', ['log', '--reverse', '--format=%s', `${sha}..HEAD`]],
    ['runner revHead', ['rev-parse', 'HEAD']],
    ['wisdom preview: the base head', ['ls-remote', 'origin', 'refs/heads/session/week1']],
    ['a session branch with dots and dashes', ['fetch', 'origin', 'session/week-1.b']],
  ])('allows %s', (_, args) => {
    expect(() => assertGitAllowed(args)).not.toThrow();
  });

  it('refuses a push anywhere but an agent branch, by HEAD or a full SHA', () => {
    for (const ref of ['refs/heads/main', 'refs/heads/session/week1', 'refs/heads/feature/x', 'refs/heads/agent/x']) {
      expect(() => assertGitAllowed(['push', 'origin', `${head}:${ref}`])).toThrow(GuardError);
    }
    expect(() => assertGitAllowed(['push', 'origin', 'HEAD:refs/heads/agent/24-x'])).not.toThrow();
    expect(() => assertGitAllowed(['push', 'origin', 'abc123:refs/heads/agent/24-x'])).toThrow(GuardError);
  });

  it('refusals name the reason, never the arguments', () => {
    for (const args of [['fetch', 'https://ghp_SECRETSECRETSECRET@example.com/r.git', 'x'], ['push', 'origin', 'HEAD:refs/heads/ghp_SECRET'], ['ghp_SECRET']]) {
      try {
        assertGitAllowed(args);
        throw new Error('allowed');
      } catch (e) {
        expect(e).toBeInstanceOf(GuardError);
        expect((e as Error).message).not.toContain('ghp_SECRET');
      }
    }
  });

  it('checks git run under sandbox-exec the same way', async () => {
    const exec = guarded(async () => ({ code: 0, stdout: '', stderr: '', timedOut: false }));
    await expect(exec('/usr/bin/sandbox-exec', ['-p', '(version 1)', 'git', 'fetch', '.', 'HEAD:main'], { timeoutMs: 1 })).rejects.toThrow(GuardError);
    await expect(exec('/usr/bin/sandbox-exec', ['-p', '(version 1)', 'git', 'status', '--porcelain', '-z', '--ignore-submodules=all'], { timeoutMs: 1 })).resolves.toMatchObject({ code: 0 });
  });
});
