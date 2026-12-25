#!/bin/sh
# Run from a private interactive terminal. Never forward the login prompt
# through chat, CI, redirected input, a command argument, or a shared log.
set -eu
case "${1:-check}" in check|release|test) action=${1:-check};; *) exit 2;; esac
if [ "$#" -gt 1 ] || [ ! -t 0 ] || [ ! -t 1 ] || [ -n "${CI:-}" ] || [ -n "${FIREBASE_TOKEN:-}" ]; then
  echo "Use a private interactive terminal with no token override." >&2
  exit 1
fi
root=$(cd "$(dirname "$0")/.." && pwd)
firebase=$(command -v firebase)
umask 077
session=$(mktemp -d /tmp/covert-firebase.XXXXXXXX)
export XDG_CONFIG_HOME="$session/config" HOME="$session" TMPDIR="$session"
cd "$session"
finish() {
  "$firebase" logout --project covert-dev-gift --non-interactive >/dev/null 2>&1 || echo "CLI revocation unconfirmed. Check Google account access." >&2
  cd /
  node -e 'const p=process.argv[1];if(/^\/tmp\/covert-firebase\.[A-Za-z0-9]{8}$/.test(p))require("node:fs").rmSync(p,{recursive:true,force:true})' "$session"
}
trap finish EXIT
trap 'exit 1' INT TERM HUP
[ "$("$firebase" --version)" = 15.14.0 ] || exit 1
"$firebase" login --project covert-dev-gift --reauth --no-localhost
node "$root/ops/gift-spark.js" "$action"
