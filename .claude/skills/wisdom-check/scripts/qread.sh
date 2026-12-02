#!/bin/sh
# wisdom-check: runs one read-only Qodo Codebase Wisdom call and keeps what it said. Only
# `qodo read <codebase|pull-request|cross-repo> <tool> ...` can run through it (the `read` gateway
# is Qodo's fail-closed read-only path), so no write tool is reachable from here.
# Saves the call's stdout to <dir>/calls/<NN>-<label>.json and its stderr (the trace id) beside it,
# appends one line to <dir>/calls.tsv, prints that line, and exits with qodo's own status.
# Usage: qread.sh <dir> <label> <codebase|pull-request|cross-repo> <tool> [flags...]
# --json is added for you. The CLI is $QODO when set, else qodo on PATH, else ~/.qodo/bin/qodo.
if [ $# -lt 4 ]; then echo "usage: $0 <dir> <label> <codebase|pull-request|cross-repo> <tool> [flags...]" >&2; exit 2; fi
dir=$1; label=$2; group=$3; tool=$4; shift 4
case $group in codebase|pull-request|cross-repo) ;; *) echo "group must be codebase, pull-request or cross-repo, not '$group'" >&2; exit 2;; esac
case $tool in ''|-*|*[!a-z-]*) echo "tool must be a plain read tool name, not '$tool'" >&2; exit 2;; esac
case $label in ''|*[!A-Za-z0-9._-]*) echo "label must be letters, digits, '.', '_' or '-', not '$label'" >&2; exit 2;; esac
q=${QODO:-}
if [ -z "$q" ]; then q=$(command -v qodo 2>/dev/null) || q="${QODO_HOME:-$HOME/.qodo}/bin/qodo"; fi
[ -x "$q" ] || { echo "qodo CLI not found (set QODO)" >&2; exit 2; }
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
