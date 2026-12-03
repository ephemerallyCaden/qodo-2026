#!/bin/sh
# wisdom-check: runs one read-only Qodo Codebase Wisdom call and keeps what it said. Only
# `qodo read <codebase|pull-request|cross-repo> <tool> ...` can run through it (the `read` gateway
# is Qodo's fail-closed read-only path), so no write tool is reachable from here.
# `qread.sh init <N>` makes a new private run directory for issue N (mktemp -d: mode 700, a random suffix,
# under $TMPDIR or /tmp) and prints its path. A fixed /tmp/wisdom-check-<N> could be made first by another
# local user, who could then read the responses or point the writes elsewhere (Qodo PR #404 ce511573).
# A call saves its stdout to <dir>/calls/<NN>-<label>.json and its stderr (the trace id) beside it,
# appends one line to <dir>/calls.tsv, prints that line, and exits with qodo's own status. <dir> must be
# a directory from `init`: a real directory (not a symlink) that you own, with no group or other access.
# Anything else is refused before qodo runs.
# Usage: qread.sh init <N>
#        qread.sh <dir> <label> <codebase|pull-request|cross-repo> <tool> [flags...]
# --json is added for you. The CLI is $QODO when set, else qodo on PATH, else ~/.qodo/bin/qodo.
if [ "${1:-}" = init ]; then
  case ${2:-} in ''|*[!0-9]*) echo "usage: $0 init <issue number>" >&2; exit 2;; esac
  [ $# -eq 2 ] || { echo "usage: $0 init <issue number>" >&2; exit 2; }
  mktemp -d "${TMPDIR:-/tmp}/wisdom-check-$2.XXXXXX" || exit 2
  exit 0
fi
if [ $# -lt 4 ]; then echo "usage: $0 init <N> | $0 <dir> <label> <codebase|pull-request|cross-repo> <tool> [flags...]" >&2; exit 2; fi
dir=$1; label=$2; group=$3; tool=$4; shift 4
case $group in codebase|pull-request|cross-repo) ;; *) echo "group must be codebase, pull-request or cross-repo, not '$group'" >&2; exit 2;; esac
case $tool in ''|-*|*[!a-z-]*) echo "tool must be a plain read tool name, not '$tool'" >&2; exit 2;; esac
case $label in ''|*[!A-Za-z0-9._-]*) echo "label must be letters, digits, '.', '_' or '-', not '$label'" >&2; exit 2;; esac
q=${QODO:-}
if [ -z "$q" ]; then q=$(command -v qodo 2>/dev/null) || q="${QODO_HOME:-$HOME/.qodo}/bin/qodo"; fi
[ -x "$q" ] || { echo "qodo CLI not found (set QODO)" >&2; exit 2; }
node -e '
  const fs = require("node:fs");
  let st;
  try { st = fs.lstatSync(process.argv[1]); } catch { st = null; }
  const why = !st ? "does not exist (make one with: qread.sh init <N>)"
    : st.isSymbolicLink() ? "is a symlink"
    : !st.isDirectory() ? "is not a directory"
    : st.uid !== process.getuid() ? "is owned by another user"
    : (st.mode & 0o077) !== 0 ? "is open to group or others (mode " + (st.mode & 0o777).toString(8) + ")"
    : "";
  if (why) { process.stderr.write("run directory " + why + ": refusing to write there\n"); process.exit(2); }
' "$dir" || exit 2
mkdir -p "$dir/calls" || exit 2
n=$(( $(ls "$dir/calls" | grep -c '\.json$') + 1 ))
base=$dir/calls/$(printf '%02d' "$n")-$label
"$q" read "$group" "$tool" "$@" --json > "$base.json" 2> "$base.err"
code=$?
trace=$(sed -n 's/^ *trace \([0-9a-f]*\).*/\1/p' "$base.err" | tail -n 1)
summary=$(node -e '
  const fs = require("node:fs");
  let ok = "?", err = "", trunc = "";
  try {
    const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    ok = d.ok === undefined ? "?" : String(d.ok);
    err = d.error_code || (d.error && (d.error.code || d.error)) || "";
    // read-file pages report truncated with a next_start_line: that is a page, not a cut-off result.
    trunc = d.next_start_line ? "more-from=" + d.next_start_line : d.truncated ? "truncated" : "";
  } catch { ok = "unparsed"; }
  process.stdout.write([ok, String(err).slice(0, 60), trunc].join("\t"));
' "$base.json" 2>/dev/null || printf 'unparsed\t\t')
line=$(printf '%02d\t%s\t%s %s %s\texit=%s\t%s\ttrace=%s' "$n" "$label" "$group" "$tool" "$*" "$code" "$summary" "${trace:-none}")
printf '%s\n' "$line" >> "$dir/calls.tsv"
printf '%s\n' "$line"
exit "$code"
