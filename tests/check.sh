#!/usr/bin/env bash
# Render the example site and assert what cross-page-refs.lua did to it.
set -euo pipefail
cd "$(dirname "$0")/.."
quarto render > /dev/null
html=_site/index.html
fail() { echo "FAIL: $1" >&2; exit 1; }
grep -q 'href="custom-name.html#def-renamed"' "$html" || fail "renamed page not linked by its output-file"
grep -q 'href="#def-hidden"' "$html" || fail "link to an excluded page was rewritten"
grep -q 'href="#def-ghost"' "$html" || fail "link to an id in a code fence was rewritten"
if grep -q 'href="other.html#lee-2020"' "$html"; then fail "bibliography key became a cross-page link"; fi
grep -q 'Lee' "$html" || fail "bibliography citation did not render"
echo "ok"
