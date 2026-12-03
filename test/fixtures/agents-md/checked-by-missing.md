# A rules file whose checks have gone (AGENTS.md Rule 12, #139)

Only the "Checked by:" lines count: `test/not-checked-here.test.ts` on any other line is never looked at.

### Rule 1: Targets that are missing
- **Checked by:** `test/no-such-file.test.ts`, `src/no-such-dir/**/*.ts`, `npm run no-such-script` and CI's `no-such-job` job.

### Rule 2: Targets that exist, and items that aren't targets
- **Checked by:** `test/lint.test.ts`, `src/scan`, `src/state/`, `src/{scan,attrib}/**`, `.github/workflows/*.yml`, `eslint.config.js`, `npm run lint`, `npm test` and the `check` job; code tokens such as `-z`, `fs`, `sendable()`, `SEND_LIMITS`, `'\x01'`, `%x01` and `#000000`. In review, `test/only-in-review.test.ts`; until it lands, review flags `src/not/yet.ts`.

### Rule 3: One brace alternative gone
- **Checked by:** `src/{scan,no-such-folder}/**`.
