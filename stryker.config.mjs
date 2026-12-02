// Stryker mutation testing (.github/workflows/mutation.yml): plants small bugs in the Rule 1–3 code and counts
// how many the tests catch. Report-only (human, 2026-12-02). Stryker isn't a dependency: the workflow runs it
// through a version-pinned npx.
export default {
  testRunner: 'vitest',
  vitest: {
    configFile: 'vitest.config.ts',
    // Only the test files whose imports reach a mutated file (vitest --related). The workflow narrows a run
    // on concrete files further, to the test files that import them directly (--testFiles).
    related: true,
    // Vitest 3's own default, as `npm test` runs: test/hooks.test.ts calls process.umask(mask), which a
    // worker thread (the runner's default pool) refuses.
    pool: 'forks',
  },
  // Each mutant runs only the tests that executed its code in the first run.
  coverageAnalysis: 'perTest',
  // The workflow passes --mutate with a PR's own files; this is the default for a run without it.
  mutate: ['src/core/classify.ts'],
  // A mutant in module-level code would rerun every related test file with a fresh module graph, each
  // file's fixture repos included. They are reported as Ignored, never dropped.
  ignoreStatic: true,
  // Vitest compiles with esbuild, which never type-checks: no need to rewrite every file with @ts-nocheck.
  disableTypeChecks: false,
  // Never fail on the score: report-only.
  thresholds: { high: 80, low: 60, break: null },
  reporters: ['clear-text', 'progress-append-only', 'json', 'html'],
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  htmlReporter: { fileName: 'reports/mutation/mutation.html' },
  // The first run takes every related test file in one fork: slower than `npm test`'s several.
  dryRunTimeoutMinutes: 10,
  // Local agent worktrees, each a whole checkout: never copied into Stryker's sandbox.
  ignorePatterns: ['/.sandboxes'],
};
