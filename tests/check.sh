#!/usr/bin/env bash
# Run tests/check-code-figures.py, tests/check-fit-equations.py, tests/check-handout-numbers.py, tests/check-handout-symbols.py, tests/check-handout-links.py, and tests/check-blank-slides.py, then render the example site and assert what cross-site-xrefs.lua, cross-page-refs.lua and a11y.lua did to it,
# and what math-xrefs.lua did to its formulas in HTML and in LaTeX.
# The a11y half runs tests/check-a11y.js, which needs Node and Playwright.
set -euo pipefail
cd "$(dirname "$0")/.."
html=_site/index.html
fail() { echo "FAIL: $1" >&2; exit 1; }
cp _quarto.yml /tmp/qwx-quarto.yml.bak
trap 'cp /tmp/qwx-quarto.yml.bak _quarto.yml' EXIT

python3 tests/check-code-figures.py || fail "breakable code figures (tests/check-code-figures.py)"
python3 tests/check-fit-equations.py || fail "wide equations (tests/check-fit-equations.py)"
python3 tests/check-handout-numbers.py || fail "handout numbers (tests/check-handout-numbers.py)"
python3 tests/check-handout-symbols.py || fail "handout symbols (tests/check-handout-symbols.py)"
python3 tests/check-handout-links.py || fail "handout links (tests/check-handout-links.py)"
python3 tests/check-blank-slides.py || fail "blank slides (tests/check-blank-slides.py)"

quarto render --to html > /dev/null 2> /tmp/qwx-render.log || { cat /tmp/qwx-render.log >&2; fail "the example site did not render"; }
grep -q 'href="custom-name.html#def-renamed"' "$html" || fail "renamed page not linked by its output-file"
grep -q 'href="otherformat.html#def-otherformat"' "$html" || fail "a docx output-file renamed the HTML link"
grep -q 'href="#def-hidden"' "$html" || fail "link to an excluded page was rewritten"
grep -q 'href="#def-ghost"' "$html" || fail "link to an id in a code fence was rewritten"
if grep -q 'href="other.html#lee-2020"' "$html"; then fail "bibliography key became a cross-page link"; fi
grep -q 'Lee' "$html" || fail "bibliography citation did not render"
grep -q 'dsc/chapters/relation-properties.html#def-antisymmetric"' "$html" || fail "an id that moved to a fallback site was not followed"
grep -q 'itds/entropy.html#def-bit"' "$html" || fail "an id that only itds holds was not found there"
grep -q 'href="other.html#def-gadget"' "$html" || fail "an alias on another page was not linked to its div"
grep -q '>Definition: Title after a gap</a>' "$html" || fail "a title after a blank line was not found"
grep -q 'see <a href="other.html#def-gap">Definition: Title after a gap</a>, part 2' "$html" || fail "a citation lost the text around its id"
grep -q 'before the title: <a href="other.html#def-gap">Title after a gap</a>' "$html" || fail "a minus sign did not drop the word before the title"
grep -q 'prints as text: <a href="other.html#def-numbered">1. A title like a list</a>' "$html" || fail "a title that looks like a list did not print as text"
grep -q 'Definition: Title after a gap</a> (part 3)' "$html" || fail "the text after an in-text citation was not set off"
grep -q '>Title after a gap</a> (part 4)' "$html" || fail "the text after a citation with a minus sign was not set off"
grep -q 'Definition: Title after a gap</a>, part 5' "$html" || fail "text with its own comma was put in brackets"
grep -q '(<a href="other.html#def-gap">Definition: Title after a gap</a>)' "$html" || fail "a space came between a bracket and its citation"
grep -q 'minus sign or not: <a href="other.html#def-widget">Definition</a>' "$html" || fail "an untitled div lost its word"
grep -q '<a href="other.html#def-gap">moved</a>' "$html" || fail "a link to a page that lost its id was not repointed"
grep -q '<a href="#def-sprocket">moved here</a>' "$html" || fail "a link to an id that moved to this page left the page"
# This project is not a website, so Quarto leaves an untouched link's .qmd address as it is.
grep -q '<a href="other.qmd#def-widget">still there</a>' "$html" || fail "a link to the page that holds its id changed"
grep -q '<a href="chapters/nested.html#def-class-first">moved into a folder</a>' "$html" || fail "an id after a class and a quoted value was not found, or its folder was lost"
grep -q '<a href="extras/unscanned.qmd#def-gap">in another folder</a>' "$html" || fail "a link to a page in an unscanned folder was repointed"
grep -q '<a href="../other.html#def-gap">moved up</a>' _site/chapters/nested.html || fail "a link from a folder to a page that lost its id was not repointed"
grep -q '<a href="../other.qmd#def-widget">still up</a>' _site/chapters/nested.html || fail "a link from a folder to the page that holds its id changed"
grep -q '<a href="other.qmd#def-nowhere">unknown</a>' "$html" || fail "a link to an id that no page defines changed"
grep -q '<a href="other.html#def-cog">a cog</a>' "$html" || fail "a link to a label on inline text on another page was not followed"
grep -q '<a href="chapters/nested.html#def-class-first">not the empty label</a>' "$html" || fail "an empty label won over the div with the same id"
grep -q '<a href="other.html#def-pinion">a pinion</a>' "$html" || fail "a label after a quoted value was not found"
grep -q 'goes to the div: <a href="chapters/nested.html#def-class-first">Definition: A div whose class and quoted note come before its id</a>, and so does <a href="chapters/nested.html#def-class-first">a link</a>' _site/other.html || fail "an empty label on its own page won over the div that moved"
grep -q '<a href="#def-in-code">in code</a>' "$html" || fail "an id in inline code was taken for a label"
for dead in def-in-code def-in-long-code def-in-value def-hidden def-ghost; do
  grep -q "the link to #$dead goes nowhere" /tmp/qwx-render.log || fail "no warning for the dead link to $dead"
done
if grep -qE 'the link to #(def-raw|fig-unknown|def-cog) goes nowhere' /tmp/qwx-render.log; then fail "a warning for a link that is not known to be dead"; fi
if grep -q 'def-old-gadget' "$html"; then fail "an alias on another page was left in a link or citation"; fi
grep -q 'href="#def-sprocket" class="quarto-xref"' "$html" || fail "an alias on this page did not become a crossref"
if grep -q '?@def-old-sprocket' "$html"; then fail "an alias on this page rendered as an unresolved crossref"; fi
grep -q 'id="def-old-sprocket" data-alias-of="def-sprocket"' "$html" || fail "an alias span was not added to its div"
grep -q 'href="https://example.com/page.html#def-old-sprocket"' "$html" || fail "an alias here changed a link to another site"
if grep -q 'aliases=' "$html"; then fail "the aliases attribute was left in the HTML"; fi
grep -q 'id="def-old-gadget" data-alias-of="def-gadget"' _site/other.html || fail "an alias span was not added on the other page"
grep -q 'qwx-a11y' "$html" || fail "a11y.css and a11y.js were not attached"
qwx_version=$(sed -n 's/^version: *//p' _extensions/qwx/_extension.yml)
grep -q "qwx-a11y-$qwx_version/" "$html" || fail "a11y.lua's dependency version is not the extension's ($qwx_version)"
node tests/check-a11y.js "$html" || fail "accessibility fixes (tests/check-a11y.js)"
node tests/check-collapse-all.js "$html" || fail "the collapse-all button (tests/check-collapse-all.js)"
node tests/check-zoom-equations.js "$html" || fail "zoomable equations (tests/check-zoom-equations.js)"
quarto render tests/slide-room.qmd > /tmp/qwx-slides.log 2>&1 || { cat /tmp/qwx-slides.log >&2; fail "tests/slide-room.qmd did not render"; }
node tests/check-slide-room.js || fail "room below a scrolling slide (tests/check-slide-room.js)"
grep -q 'id="watch-example-lecture" class="watch-anchor"' "$html" || fail "a Watch box was not anchored from its first link"
grep -q 'id="watch-example-lecture-2" class="watch-anchor"' "$html" || fail "a repeated Watch anchor was not made unique"
grep -q 'id="watch-kept" class="watch-anchor"' "$html" || fail "an author-written Read box id was not moved to its anchor"
[ "$(grep -c 'class="videos" data-collapse="false"' "$html")" -eq 2 ] || fail "not every Watch box was made foldable"
grep -q 'id="read-unfolded-reading" class="watch-anchor"' "$html" || fail "a collapse=none Read box lost its anchor"
grep -A1 'id="read-unfolded-reading"' "$html" | grep -q '<div class="reading">$' || fail "a collapse=none Read box was made foldable"
# apostrophes.lua: a quote right after a link is an apostrophe, and one after a space still opens a quotation.
grep -q 'Apostrophe one</a>’s notes' "$html" || fail "an apostrophe after a link printed as an opening quote"
grep -q 'Apostrophe three</a>’s students’ work' "$html" || fail "an apostrophe after a link started a quotation"
grep -q 'Apostrophe two</a>’s ‘quoted’ word' "$html" || fail "a quotation after an apostrophe lost its opening mark"
grep -q 'Apostrophe five</a>’s ‘two words’ and' "$html" || fail "a two-word quotation after an apostrophe lost its opening mark"
grep -q 'Apostrophe six</a>’s ’90s students’ work' "$html" || fail "an apostrophe before a year became an opening quote"
grep -q 'Apostrophe seven</a>’s ‘broken’ line' "$html" || fail "a quotation after a line break lost its opening mark"
grep -q 'Apostrophe eight</a>’s (‘bracketed’) word' "$html" || fail "a quotation in brackets lost its opening mark"
grep -q 'Apostrophe ten</a>’s it’s—‘dashed’ word' "$html" || fail "a quotation after a dash lost its opening mark"
grep -q 'Apostrophe eleven</a>’s ‘1’ label' "$html" || fail "a quoted number lost its opening mark"
grep -q 'wait ’til the students’ exam' "$html" || fail "a clipped word's apostrophe became an opening quote"
grep -q 'Apostrophe four</a> ‘quoted’' "$html" || fail "a quotation after a link lost its marks"

# math-xrefs.lua: a citation inside a formula becomes a numbered link.
has() { grep -qF -- "$1" "$html" || fail "$2"; }
has '\text{(}\href{#thm-example-second}{\text{Theorem~2}}\text{)}' "a theorem cited in a formula was not numbered and linked"
has '\text{(by }\href{#thm-example-first}{\text{Theorem~1}}\text{, with }' "the text around a citation in a formula was lost"
has '\left\{ \text{(}\href{other.html#def-gap}{\text{Definition: Title after a gap}}\text{)} \right.' "an id on another page, or an escaped brace, was not handled in a formula"
has '\href{other.html#def-widget}{\text{Definition on another page}}\text{ and }\href{#def-sprocket}{\text{Definition~1}}' "an untitled div or an alias was not linked in a formula"
has '\href{#eq-example-doubling}{\text{Equation~1}}' "an equation cited in a formula was not numbered"
has '\href{custom-name.html#def-renamed}{\text{Definition 4 in Renamed page}}' "the label that a site's own filter gave an id was overwritten in a formula"
has '(@thm-nowhere)' "an unknown id in a formula was changed"
grep -q 'cannot resolve @thm-nowhere' /tmp/qwx-render.log || fail "no warning for an unknown id in a formula"
has '(@sec-far)' "a section cited in a formula was changed"
has '\text{(}\href{#thm-example-inner}{\text{Theorem~3}}\text{, }\href{#thm-example-outer}{\text{Theorem~4}}\text{, }\href{#rem-example-first}{\text{Remark~1}}\text{)}' "nested theorems or a remark were not numbered in a formula"
has '\text{(\textbf{by Theorem~1}, {as Definition: Title after a gap}, for $\href{#eq-example-attributes}{\text{Equation~2}}$ and \(\href{other.html#def-gap}{\text{Definition: Title after a gap}}\))}' "a citation in bold text, a group or nested math was not handled"
has '(@nte-far)' "a callout cited in a formula was changed"
grep -q 'in a sentence, <a href="other.html#nte-far"[^>]*>See</a>, is a link' "$html" || fail "a callout cited in a sentence was not linked"
has '\href{#eq-example-last}{\text{Equation~3}}' "an equation after one with attributes has the wrong number"
if grep -qF 'qwx-math-targets' "$html"; then fail "the math targets were left in the page's metadata"; fi
# Quarto's own numbers, which the formulas must repeat.
for numbered in 'Theorem 1 (Doubling adds' 'Theorem 2 (Doubling twice' 'Theorem 3 (The inner' 'Theorem 4 (A theorem that holds'; do
  # A here-string, not a pipe: grep -q stops at its first match, and under
  # pipefail the writer it cuts off fails the check at random.
  grep -qF "$numbered" <<< "$(tr '\302\240' '  ' < "$html" | tr -s ' ')" || fail "Quarto did not number: $numbered"
done
quarto render example.qmd --to latex > /tmp/qwx-latex.log 2>&1 || { cat /tmp/qwx-latex.log >&2; fail "example.qmd did not render to LaTeX"; }
grep -rqF '\text{Theorem~\ref{thm-example-second}}' _site/ || fail "a theorem cited in a formula has no \\ref in LaTeX"

# The same exclusion written as a flow list.
cat > _quarto.yml <<'YML'
project:
  output-dir: _site
  render: ["*.qmd", "!excluded.qmd"]
YML
quarto render --to html > /dev/null
grep -q 'href="#def-hidden"' "$html" || fail "flow-list exclusion ignored"
quarto render example.qmd --to html -M qwx-collapse-all:false > /dev/null 2>&1
if grep -q 'qwx-collapse-all' "$html"; then fail "qwx-collapse-all: false did not turn the button off"; fi
quarto render example.qmd --to html -M qwx-zoom-equations:false > /dev/null 2>&1
if grep -q 'qwx-zoom-equations-' "$html"; then fail "qwx-zoom-equations: false did not turn zooming off"; fi
echo "ok"
