// What may reach the user's own agent (agent bridge §9): every secret path and content shape in the contract's
// list is refused whole, and so is text that isn't plain UTF-8; ordinary code is not.
import { describe, expect, it } from 'vitest';
import { blobRefusal, diffRefusal, pathNameRefusal, secretContent, secretPath, SEND_LIMITS, unsendableText } from '../src/core/send-rules.js';

describe('secretPath', () => {
  it.each([
    '.env', '.env.local', 'config/.env.production', 'certs/server.pem', 'a/b/tls.key', 'store.p12', 'x.pfx', 'release.keystore', 'android/app.jks',
    'id_rsa', 'home/id_rsa.pub', 'id_ed25519', '.npmrc', 'pkg/.netrc', 'credentials', 'credentials.json', 'aws/credentials.yml', 'secrets.yaml',
    'deploy/secrets.json', '.aws/config', 'home/.ssh/known_hosts', '.ENV', 'ID_RSA', 'Server.PEM',
  ])('refuses %s', (p) => expect(secretPath(p)).toBe(true));

  it.each([
    'src/env.ts', 'src/environment.ts', 'docs/keys.md', 'src/keyboard.ts', 'monkey.ts', 'src/credential-form.tsx', 'my-secrets.md', 'secrets',
    'src/aws/client.ts', 'ssh/notes.md', 'README.md', 'package.json',
  ])('lets %s through', (p) => expect(secretPath(p)).toBe(false));
});

describe('secretContent', () => {
  it.each([
    ['a private key block', '-----BEGIN RSA PRIVATE KEY-----'],
    ['an OpenSSH key block', '-----BEGIN OPENSSH PRIVATE KEY-----'],
    ['an AWS key id', `const id = "AKIA${'A'.repeat(16)}";`],
    ['a GitHub token', `ghp_${'a'.repeat(36)}`],
    ['a GitHub server token', `ghs_${'B1'.repeat(18)}`],
    ['a fine-grained GitHub token', 'token = github_pat_11AAAA'],
    ['an Anthropic key', 'ANTHROPIC_API_KEY=sk-ant-api03-xyz'],
    ['a Slack token', 'xoxb-1234-abcd'],
    ['a Google API key', `AIza${'x'.repeat(35)}`],
  ])('refuses %s', (_name, text) => expect(secretContent(`+${text}`)).toBe(true));

  it('lets ordinary code through', () => {
    expect(secretContent('export const AKIA = 1; // a public key: -----BEGIN PUBLIC KEY-----')).toBe(false);
    expect(secretContent(`ghp_${'a'.repeat(20)} sk-ant xox-`)).toBe(false);
  });
});

describe('unsendableText and the refusals', () => {
  it('refuses a NUL byte and U+FFFD, the mark of bytes that were not UTF-8', () => {
    expect(unsendableText('a\0b')).toBe(true);
    expect(unsendableText('caf\uFFFD')).toBe(true);
    expect(unsendableText('café ✓ 字')).toBe(false);
  });

  it('refuses a blob for a secret first, then excluded or unreadable, then too large', () => {
    expect(blobRefusal('.env', 'A=1', true)).toBe('secret');
    expect(blobRefusal('src/a.ts', `"AKIA${'Q'.repeat(16)}"`, false)).toBe('secret');
    expect(blobRefusal('package-lock.json', '{}', true)).toBe('excluded');
    expect(blobRefusal('src/a.ts', 'a\0b', false)).toBe('excluded');
    expect(blobRefusal('src/a.ts', 'x'.repeat(SEND_LIMITS.bytes + 1), false)).toBe('too-large');
    expect(blobRefusal('src/a.ts', 'é'.repeat(SEND_LIMITS.bytes / 2 + 1), false)).toBe('too-large'); // bytes, not characters
    expect(blobRefusal('src/a.ts', 'a\n'.repeat(SEND_LIMITS.lines + 1), false)).toBe('too-large');
    expect(blobRefusal('src/a.ts', 'a\n'.repeat(SEND_LIMITS.lines), false)).toBeNull(); // a final newline is not a line
    expect(blobRefusal('src/a.ts', 'export const a = 1;\n', false)).toBeNull();
    // its name by the same rule as every name sent (Qodo c65f4aa8): a key's shape, a character that could forge a line
    expect(blobRefusal(`src/AKIA${'Q'.repeat(16)}.ts`, 'x', false)).toBe('secret');
    expect(blobRefusal('src/a\n.ts', 'x', false)).toBe('excluded');
    expect(blobRefusal('src/\u202Ets.a', 'x', false)).toBe('excluded');
  });

  it("refuses a diff for its path, its old path or its lines, and never for its size", () => {
    expect(diffRefusal('config/app.json', '.env', ['@@ -1 +1 @@', '+a'], false)).toBe('secret');
    expect(diffRefusal('src/a.ts', null, ['@@ -0,0 +1 @@', `+const k = "sk-ant-${'z'.repeat(8)}";`], false)).toBe('secret');
    expect(diffRefusal('yarn.lock', null, ['@@ -1 +1 @@'], true)).toBe('excluded');
    expect(diffRefusal('src/a.ts', null, ['@@ -1 +1 @@', '+\uFFFD'], false)).toBe('excluded');
    expect(diffRefusal('src/a.ts', null, ['@@ -0,0 +1 @@', `+${'x'.repeat(SEND_LIMITS.bytes * 2)}`], false)).toBeNull();
  });
});

describe('a path as the agent would read it (Qodo PR #286 0901c2ab)', () => {
  it('is refused with a control or format character, a line separator, or bytes that were not UTF-8', () => {
    for (const p of ['a\nb.ts', 'a\tb.ts', 'a\u0001b.ts', 'a\u007fb.ts', 'a\u202eb.ts', 'a\u2028b.ts', 'caf\uFFFD.ts']) expect(pathNameRefusal(p), JSON.stringify(p)).toBe('excluded');
    for (const p of ['src/a b.ts', 'src/café.ts', 'docs/字.md', 'x/(renamed).ts']) expect(pathNameRefusal(p), p).toBeNull();
    expect(pathNameRefusal(`keys/AKIA${'Q'.repeat(16)}.txt`)).toBe('secret');
    expect(pathNameRefusal('deploy/.env.local')).toBe('secret');
  });

  it("refuses a diff for its path's shape or characters, as for its lines", () => {
    const lines = ['@@ -0,0 +1 @@', '+ok'];
    expect(diffRefusal(`keys/AKIA${'Q'.repeat(16)}.txt`, null, lines, false)).toBe('secret');
    expect(diffRefusal('src/ok.ts', `old/ghp_${'a'.repeat(36)}.ts`, lines, false)).toBe('secret');
    expect(diffRefusal('src/new\nline.ts', null, lines, false)).toBe('excluded');
    expect(diffRefusal('src/ok.ts', 'src/old\u0001.ts', lines, false)).toBe('excluded');
    expect(diffRefusal('src/ok.ts', null, lines, false)).toBeNull();
  });
});
