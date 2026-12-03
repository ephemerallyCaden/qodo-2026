// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// Determinism (CONSTITUTION principle 3, design §6.3): pipeline code may not read
// clocks or unseeded randomness, and must sort by codepoint, not locale.
const determinism = {
  'no-restricted-properties': ['error',
    { object: 'Math', property: 'random', message: 'Use the seeded PRNG (determinism).' },
    { object: 'Date', property: 'now', message: 'No wall-clock time in the pipeline (determinism).' },
    { object: 'performance', property: 'now', message: 'No wall-clock time in the pipeline (determinism).' },
    { object: 'crypto', property: 'randomUUID', message: 'No unseeded randomness (determinism).' },
  ],
  'no-restricted-syntax': ['error',
    { selector: 'NewExpression[callee.name="Date"][arguments.length=0]', message: 'new Date() reads the wall clock (determinism).' },
    { selector: 'CallExpression[callee.property.name="localeCompare"]', message: 'Sort by codepoint (byCodepoint), not locale.' },
  ],
};

// The web view (#30, principle 3): the same bans, plus three.js's Clock (it reads performance.now)
// and requestAnimationFrame outside web/src/loop.ts, the one place that turns display time into
// frame numbers. (Colour literals in web/ are checked by test/palette.test.ts.)
const rafProperties = ['window', 'globalThis'].map((object) =>
  ({ object, property: 'requestAnimationFrame', message: 'Only web/src/loop.ts reads display time (determinism).' }));
const webDeterminism = {
  ...determinism,
  'no-restricted-properties': ['error', ...determinism['no-restricted-properties'].slice(1), ...rafProperties],
  'no-restricted-syntax': ['error',
    ...determinism['no-restricted-syntax'].slice(1),
    { selector: 'NewExpression[callee.property.name="Clock"], NewExpression[callee.name="Clock"]', message: 'THREE.Clock reads the wall clock; render from frame numbers (determinism).' },
  ],
  'no-restricted-globals': ['error',
    { name: 'requestAnimationFrame', message: 'Only web/src/loop.ts reads display time (determinism).' },
  ],
};

// NUL-framed git output (AGENTS.md Rule 7, #24, #142): a path can hold any byte but NUL, so code that
// parses git output never frames it with U+0001. Bans a string or template holding it (`'\x01'`,
// `'\u0001'` or the raw byte) or a `%x01` git format, and a regex matching it. esquery compiles each
// `/…/` below: in a value, U+0001 or `%x01`; in a regex's source, U+0001 itself or an escape for it.
const CTRL_A = String.raw`\u0001|%x01`;
const CTRL_A_IN_REGEX = String.raw`\u0001|\\x01|\\u0001|\\u\{0*1\}|\\c[Aa]`;
const ctrlA = 'U+0001 can be part of a path: parse git output with -z on NUL, by position (AGENTS.md Rule 7).';
const ctrlASyntax = [
  { selector: `Literal[value=/${CTRL_A}/]`, message: ctrlA },
  { selector: `TemplateElement[value.cooked=/${CTRL_A}/]`, message: ctrlA },
  { selector: `Literal[regex.pattern=/${CTRL_A_IN_REGEX}/]`, message: ctrlA },
];
// And a git argv array literal that asks for a path listing (Rule 7's list) without `-z` in the same
// array. An array that gets its `-z` from a spread constant isn't seen, so put `-z` in the literal.
// One starting with `read` is a Qodo CLI read (`qodo read codebase grep`, factory/wisdom.ts), not git's:
// git has no `read` command.
const PATH_LISTING = String.raw`^(--name-only|--name-status|--numstat|--raw|ls-tree|ls-files|grep)$`;
const noZ = {
  selector: `ArrayExpression:has(> Literal[value=/${PATH_LISTING}/]):not(:has(> Literal[value=/^(-z|--null)$/])):not(:has(> Literal:first-child[value="read"]))`,
  message: 'git output that lists paths is read with -z and parsed on NUL; put -z in this argv (AGENTS.md Rule 7).',
};
const gitOutputSyntax = [...ctrlASyntax, noZ];

// State files go through src/state (AGENTS.md Rule 10, #126): outside src/state/**, src/** never
// writes, renames, removes, links, creates or chmods a file itself. Bans importing an fs call that
// does (any namespace or default fs import too, which could reach one), an open() or openSync() with
// a write flag (a 'w', 'a' or '+' string or an O_WRONLY, O_RDWR, O_CREAT, O_APPEND, O_TRUNC or
// O_EXCL constant, anywhere), and fs reached by import() or require(). Reads aren't banned here.
const FS_WRITES = [
  'writeFile', 'appendFile', 'rename', 'unlink', 'mkdir', 'mkdtemp', 'rm', 'rmdir', 'cp', 'copyFile', 'symlink', 'link',
  'truncate', 'ftruncate', 'chmod', 'lchmod', 'fchmod', 'chown', 'lchown', 'fchown', 'utimes', 'lutimes', 'futimes', 'write', 'writev',
].flatMap((name) => [name, `${name}Sync`]);
const stateIo = 'State files go through the guarded helpers in src/state (AGENTS.md Rule 10).';
const stateIoImports = {
  'no-restricted-imports': ['error', { paths: ['fs', 'node:fs', 'fs/promises', 'node:fs/promises'].map((name) =>
    ({ name, importNames: [...FS_WRITES, 'createWriteStream', 'promises', 'default'], message: stateIo })) }],
};
const OPEN = String.raw`/^open(Sync)?$/`;
const WRITE_FLAG = String.raw`/^O_(WRONLY|RDWR|CREAT|APPEND|TRUNC|EXCL)$/`;
const FS_MODULE = String.raw`/^(node:)?fs(\/promises)?$/`;
const stateIoSyntax = [
  { selector: `CallExpression:matches([callee.name=${OPEN}], [callee.property.name=${OPEN}])[arguments.1.value=/[wa+]/]`, message: stateIo },
  { selector: `Identifier[name=${WRITE_FLAG}]`, message: stateIo },
  { selector: `ImportExpression[source.value=${FS_MODULE}]`, message: stateIo },
  { selector: `CallExpression[callee.name="require"][arguments.0.value=${FS_MODULE}]`, message: stateIo },
];

/** One no-restricted-syntax setting from several lists: a later setting replaces an earlier one, so each must hold all of a file's bans. */
const syntax = (...lists) => ({ 'no-restricted-syntax': ['error', ...lists.flat()] });

export default tseslint.config(
  // .sandboxes/ holds agent and feature worktrees: each is its own checkout, linted there.
  { ignores: ['dist/', 'factory/dist/', 'node_modules/', 'coverage/', '.sandboxes/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // The render stand-in (#31) is render code: a frame must be a pure function of (input, frame).
  { files: ['src/core/**', 'src/scan/**', 'src/attrib/**', 'test/render/standin/**'], rules: determinism },
  // Rule 7 covers every module that parses git output: all of src/** and the agent runner (factory/**).
  // Rule 10 covers src/** outside the src/state helpers; factory/** keeps its own (AGENTS.md Rule 10).
  { files: ['src/**'], ignores: ['src/state/**'], rules: syntax(gitOutputSyntax, stateIoSyntax) },
  { files: ['src/state/**', 'factory/**'], rules: syntax(gitOutputSyntax) },
  // Keeps the determinism selectors: a later no-restricted-syntax replaces the earlier one.
  { files: ['src/core/**', 'src/scan/**', 'src/attrib/**'], rules: syntax(determinism['no-restricted-syntax'].slice(1), gitOutputSyntax, stateIoSyntax) },
  { files: ['src/**'], ignores: ['src/state/**', 'src/core/**'], rules: stateIoImports },
  { files: ['web/src/**'], rules: webDeterminism },
  {
    // loop.ts is the one clock read: it may call requestAnimationFrame, and nothing else changes.
    files: ['web/src/loop.ts'],
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-properties': ['error', ...webDeterminism['no-restricted-properties'].slice(1).filter((r) => !rafProperties.includes(r))],
    },
  },
  {
    // src/core is pure and isomorphic: no Node built-ins, nothing outside core (design §3).
    files: ['src/core/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        { group: ['node:*', 'fs', 'path', 'os', 'child_process', 'crypto'], message: 'src/core must stay isomorphic (no Node built-ins).' },
        { group: ['**/scan/**', '**/attrib/**', '**/state/**', '**/cli', '**/cli.js', '**/server/**'], message: 'src/core imports nothing outside core.' },
      ] }],
    },
  },
  {
    // #53: a test's temp dirs come from tempDir() (test/fixtures/tmp.ts), which removes them after
    // the file and lets the run check none is left. The run's own manifest dir is the one exception.
    files: ['test/**'],
    ignores: ['test/fixtures/tmp.ts', 'test/setup/temp-check.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: ['fs', 'node:fs', 'fs/promises', 'node:fs/promises'].map((name) => ({ name,
        importNames: ['mkdtemp', 'mkdtempSync'], message: 'Make test temp dirs with tempDir() from test/fixtures/tmp.ts, which removes them (#53).' })) }],
    },
  },
);
