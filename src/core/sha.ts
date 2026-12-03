// The one full-commit-id check (#185): the live event stream, the API's `at` and the state readers
// agree on which heads exist. No package imports, so the view and the render stand-ins can load it.

/**
 * A full commit id: exactly 40 lowercase hex digits (SHA-1), or 64 in a SHA-256 repo. Anything else
 * (an abbreviation, an option such as `--output=…`, a rev like `HEAD~1`, a trailing newline) is refused.
 * A blob's or tree's full id has the same shape, so their readers use it too.
 */
export const isSha = (v: unknown): v is string => typeof v === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(v);
