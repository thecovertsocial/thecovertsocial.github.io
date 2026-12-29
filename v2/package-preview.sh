#!/bin/sh
set -eu
npm run build
out=$(mktemp -d)
mkdir "$out/preview" "$out/preview/licenses"
mkdir "$out/preview/docs"
mkdir "$out/preview/llm"
cp test-server.js live-audit.js "$out/preview/"
cp llm/*.js llm/package*.json "$out/preview/llm/"
cp -r ops MILESTONE2.md MIGRATION.md package-lock.json merge.js firestore.rules "$out/preview/"
cp -r docs/holdout.json docs/intelligence "$out/preview/docs/"
cp -r public intelligence catalog.js reference.js providers.js INTELLIGENCE.md package.json server.js preview.js validation.js projection.js PROGRESS.md FIREBASE.md CATALOG.md COVERAGE.md REGRESSION.md "$out/preview/"
for license in node_modules/*/LICENSE* node_modules/@*/*/LICENSE*; do
  if test -f "$license"; then
    name=$(echo "$license" | tr / -)
    cp "$license" "$out/preview/licenses/$name"
  fi
done
tar -C "$out" -czf "$out/covert-social-v2.tar.gz" preview
echo "$out/covert-social-v2.tar.gz"
