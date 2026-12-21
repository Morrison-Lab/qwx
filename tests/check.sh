#!/usr/bin/env bash
# Render the example site and assert what cross-site-xrefs.lua, cross-page-refs.lua and a11y.lua did to it.
# The a11y half runs tests/check-a11y.js, which needs Node and Playwright.
set -euo pipefail
cd "$(dirname "$0")/.."
html=_site/index.html
fail() { echo "FAIL: $1" >&2; exit 1; }
cp _quarto.yml /tmp/qwx-quarto.yml.bak
trap 'cp /tmp/qwx-quarto.yml.bak _quarto.yml' EXIT

quarto render --to html > /dev/null
grep -q 'href="custom-name.html#def-renamed"' "$html" || fail "renamed page not linked by its output-file"
grep -q 'href="otherformat.html#def-otherformat"' "$html" || fail "a docx output-file renamed the HTML link"
grep -q 'href="#def-hidden"' "$html" || fail "link to an excluded page was rewritten"
grep -q 'href="#def-ghost"' "$html" || fail "link to an id in a code fence was rewritten"
if grep -q 'href="other.html#lee-2020"' "$html"; then fail "bibliography key became a cross-page link"; fi
grep -q 'Lee' "$html" || fail "bibliography citation did not render"
grep -q 'dsc/chapters/relation-properties.html#def-antisymmetric"' "$html" || fail "an id that moved to a fallback site was not followed"
grep -q 'qwx-a11y' "$html" || fail "a11y.css and a11y.js were not attached"
node tests/check-a11y.js "$html" || fail "accessibility fixes (tests/check-a11y.js)"
grep -q 'id="watch-example-lecture" class="watch-anchor"' "$html" || fail "a Watch box was not anchored from its first link"
grep -q 'id="watch-example-lecture-2" class="watch-anchor"' "$html" || fail "a repeated Watch anchor was not made unique"
grep -q 'id="watch-kept" class="watch-anchor"' "$html" || fail "an author-written Read box id was not moved to its anchor"
grep -q 'class="videos" data-collapse="false"' "$html" || fail "a Watch box was not made foldable"

# The same exclusion written as a flow list.
cat > _quarto.yml <<'YML'
project:
  output-dir: _site
  render: ["*.qmd", "!excluded.qmd"]
YML
quarto render --to html > /dev/null
grep -q 'href="#def-hidden"' "$html" || fail "flow-list exclusion ignored"
echo "ok"
