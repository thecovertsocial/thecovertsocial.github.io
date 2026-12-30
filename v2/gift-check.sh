#!/bin/sh
# Localhost only. Never accepts a project argument. Production is out of scope.
set -eu
node gift-gate-test.js
npm run test:staging
npm run test:pages
npm run build:gift
site=$(mktemp -d)
ln -s "$PWD/gift-dist" "$site/gift"
python3 -m http.server 4293 --bind 127.0.0.1 --directory "$site" >"$site/http.log" 2>&1 &
web=$!
trap 'kill "$web" 2>/dev/null || true' EXIT
npx -y firebase-tools@15.14.0 emulators:exec --project demo-covert-gift --config firebase-gift.json --only auth,firestore "node --import ./test-diagnostics.js gift-rules-test.js && node --import ./test-diagnostics.js gift-test.js && node --import ./test-diagnostics.js gift-rules-test.js --gallery && node --import ./test-diagnostics.js gift-rules-test.js --staging && node --import ./test-diagnostics.js gift-test.js && node --import ./test-diagnostics.js recognition-browser-test.js && node --import ./test-diagnostics.js gift-smoke-test.js"
