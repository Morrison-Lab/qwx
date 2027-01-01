# qwx

qwx ("qwt extension") is a [Quarto](https://quarto.org/) extension
that will hold what the lab's notes sites share:
the Lua filters, and later the shared theme and page scripts
([qwt#202](https://github.com/Morrison-Lab/qwt/issues/202)).
So far it holds `cross-site-xrefs.lua`, `cross-page-refs.lua`, `math-xrefs.lua`, `a11y.lua`, `fit-equations.lua`, `handout-numbers.lua`, `handout-symbols.lua`, `apostrophes.lua`, `collapse-all.lua`, `zoom-equations.lua`, `slide-room.lua`, `label-first.lua`, `breakable-code-figures.lua`, `drop-blank-slides.lua`, and `watch-callouts.lua`.
The Racket engine lives in the qwt template instead, which syncs it to the sites ([qwt#257](https://github.com/Morrison-Lab/qwt/issues/257)).
Sites built from the [qwt](https://github.com/Morrison-Lab/qwt) template will install it
instead of each maintaining its own version.

## Installation

From the root of a Quarto project:

```bash
quarto add Morrison-Lab/qwx
```

This copies the extension into `_extensions/Morrison-Lab/qwx/`.
Commit that folder.
To pick up a newer version later, run:

```bash
quarto update Morrison-Lab/qwx
```

## Usage

Enable the filters in `_quarto.yml` or in a page's front matter:

```yaml
filters:
  - qwx
```

That runs `cross-site-xrefs.lua`, then `cross-page-refs.lua`, `math-xrefs.lua`, `a11y.lua`, `fit-equations.lua`, `handout-numbers.lua`, `handout-symbols.lua`, `apostrophes.lua`, `collapse-all.lua`, `zoom-equations.lua`, and `slide-room.lua`.
A site that lists the filters by path instead adds `_extensions/Morrison-Lab/qwx/a11y.lua`.

A div holds only one id, so `cross-page-refs.lua` lets a div name the old ids it still answers to
([mcs#463](https://github.com/Morrison-Lab/mcs/issues/463)):

```markdown
::: {#def-nonnegative-integers aliases="def-natural-numbers"}
```

A citation of the old id, `@def-natural-numbers`, then becomes a numbered cross-reference to the div on its own page and a link to it from other pages.
A link to `#def-natural-numbers` is pointed at the div the same way.
The filter also puts an empty span with the old id inside the div, so an old URL still lands there;
its `data-alias-of` attribute names the div's own id.
List several old ids with spaces between them.

A link that names a page, `[text](page.qmd#def-gap)`, goes to the page that holds the id when `page.qmd` no longer does,
so a div can move to another page without an edit to the links that name its old one.
The filter sees the ids of divs and of headings with a `sec-` id, on pages at the site root and in `chapters/` (`PAGE_DIRS` in the filter);
a link to any other id, such as a chunk's label, stays as written.

In a PDF or Word handout, a link to another page or file of the same site gets its full address,
so `[text](page.qmd#def-gap)` opens the published page.
Quarto leaves the source path there, which opens nothing.
A link inside a formula gets its full address too, where a site's own filter, listed before qwx, names its target in `page-xrefs-math`.
The address comes from the `site-url` in `_quarto-website.yml` or `_quarto.yml`;
without one, the links stay as written.

A citation keeps the text around its id when the div is on another page:
`[see @def-gap, part 2]` prints "see", then the link, then ", part 2".
`[-@def-gap]` links the div's title without the word "Definition";
a div with no title keeps the word.

`math-xrefs.lua` numbers and links a citation inside a formula, such as the reason `\text{(@thm-spectral)}` beside a derivation step,
which Quarto leaves as raw text ([qwx#26](https://github.com/Morrison-Lab/qwx/issues/26)).
A citation of a div on this page prints as "Theorem 2".
One on another page prints as "Definition: Trace", or as "Definition on another page" when the title is longer than 40 characters or holds a symbol.
A figure, a table, a section, a callout, or an equation on another page cannot be cited in a formula: the filter leaves the text as written and warns.
The numbers match Quarto's default ones, so a site that sets the `crossref` option `chapters`, or a title such as `thm-title`, should not use this filter.
List `cross-page-refs.lua` before it.

`a11y.lua` attaches `a11y.css` and `a11y.js` to HTML output.
They fix the WCAG 2.1 AA failures that axe-core found on the lab's notes sites
([csci201#203](https://github.com/Morrison-Lab/csci201/issues/203)):
collapsible callout headers that a keyboard cannot open,
links that only colour sets apart from running text,
and page labels, breadcrumbs, the active contents entry, unselected tabs, and reference links below 4.5:1 contrast.
They also wrap long code in a list item or a caption,
which [ran off the edge of a phone screen](https://github.com/Morrison-Lab/qwx/issues/64).
Set `qwx-a11y: false` in a page's front matter to turn them off.

`fit-equations.lua` keeps a wide display equation on the page in PDF output,
where the reasons beside the steps of a long derivation are otherwise cut off at the right margin
([rme#1154](https://github.com/Morrison-Lab/rme/issues/1154)).
LaTeX measures each display:
one that fits the line prints as written,
a wider one prints each reason on its own row under its step,
and one that is still too wide is also scaled down to the line.
A display that numbers its own rows, as with `\tag`, or that holds a footnote or `\verb`, is left alone.
Set `qwx-fit-equations: false` in a page's front matter to turn it off.

`handout-numbers.lua` numbers definitions, theorems, exercises, and the like 1, 2, 3, ... through a whole PDF handout, as the web page does
([qwx#38](https://github.com/Morrison-Lab/qwx/issues/38)).
Without it, Quarto restarts every count at each section, so one handout can hold several results called "Theorem 0.1".
It leaves a book alone, and any page that sets the `crossref` option `chapters`.
A site that has the same `\counterwithout` lines in its own PDF header can delete them.
Set `qwx-handout-numbers: false` in a page's front matter to turn it off.

`handout-symbols.lua` prints these characters in a PDF whose font lacks them,
as Latin Modern, the default font, does
([#44](https://github.com/Morrison-Lab/qwx/issues/44), [psw#395](https://github.com/Morrison-Lab/psw/issues/395)):

- the koppas ϙ and Ϙ, which the shared macros use for ratios
- the marks ✅, ❌, and ⚠, drawn as a green check mark, a red cross, and a warning triangle
- the faces 😊 and 😞 and the robot 🤖, drawn as a green smile, a red frown, and a black robot
- the lines of a folder tree, such as ├── and │
- these math characters, even in code: β, λ, μ, ν, ≤, ≥, ≠, ≈, ∘, ℕ, and ℍ <!-- check-number-sets: allow: lists the characters the filter prints -->
- the Command key's sign, ⌘
- the narrow no-break space (U+202F), in code blocks

LaTeX otherwise leaves them out, so an odds ratio lost its symbol, and a table of ✅ and ❌ had empty cells.
It needs LuaLaTeX (Quarto's default) or XeLaTeX, and does nothing under pdfLaTeX.
✅, ❌, ⚠, the faces, and the robot do not copy out of the PDF as themselves.
Under LuaLaTeX, ✅ and ❌ copy as ✓ and ✗, and the others copy as their names, such as "SMILE".
Under XeLaTeX, they copy as unrelated characters.
The koppas, ⌘, and the tree lines come from the TeX package `newcomputermodern`, and ⚠, the faces, and the robot come from `fontawesome5`.
Quarto installs either package when a page needs it;
where a build cannot install packages, add them to its TeX installation.
Set `qwx-handout-symbols: strict` in a site's `_quarto.yml`
to stop the build at any other character that the font lacks, instead of leaving it out.
The LaTeX log then names the character on its `Missing character` line.
Set `qwx-handout-symbols: false` in a page's front matter to turn it off.

`apostrophes.lua` prints the apostrophe in `[Hutchinson](url)'s` as an apostrophe
([lds#4245](https://github.com/Morrison-Lab/lds/issues/4245)).
Pandoc reads a single quote right after a link, emphasis, code or math as an opening quote
when more single quotes follow in the paragraph.

`collapse-all.lua` attaches `collapse-all.css` and `collapse-all.js` to HTML pages (not slides).
They add a floating button that folds, or opens, every collapsible callout and `<details>` block on the page
([rme#763](https://github.com/Morrison-Lab/rme/issues/763)).
A page with no such box gets no button.
Set `qwx-collapse-all: false` in a page's front matter to turn it off.

`zoom-equations.lua` attaches `zoom-equations.css` and `zoom-equations.js` to HTML pages (not slides).
A click or tap on a display equation opens it in a larger view, as Quarto's lightbox does for an image
([rme#745](https://github.com/Morrison-Lab/rme/issues/745)).
A click on a symbol opens the view too, instead of starting MathJax's explorer there.
A keyboard still explores the equation as before:
the Tab key reaches it, and the arrow keys move through its parts.
A keyboard reaches the larger view through a button that shows when it takes focus.
Its name holds the equation's number, as in "Zoom equation 3", or "Zoom unnumbered equation 2" for one without a number.
Set `qwx-zoom-equations: false` in a page's front matter to turn it off.

`slide-room.lua` attaches `slide-room.js` to reveal.js slides.
A slide that scrolls then has some room below its last line,
so that line clears the menu button, the theme picker, and the slide number
([qwx#46](https://github.com/Morrison-Lab/qwx/issues/46)).
A slide that fits is left alone.
Set `qwx-slide-room: false` in a deck's front matter to turn it off.

`label-first.lua` runs after Quarto's own filters and only in PDF output, which an extension's `_extension.yml` can request only in an object form that Quarto before 1.10 rejects (the extension supports `>=1.4.0`), so a site lists it by path:

```yaml
filters:
  - at: post-render
    path: _extensions/Morrison-Lab/qwx/label-first.lua
```

`breakable-code-figures.lua` lets a figure that shows its code break across pages in PDF output,
where LaTeX would otherwise set it as one box and cut it off at the bottom of the page, caption included
([lds#2471](https://github.com/Morrison-Lab/lds/issues/2471), [sds#764](https://github.com/Morrison-Lab/sds/issues/764)).
It also shades code line by line inside a callout, so a long chunk there can break too,
leaves section numbers off tab headings such as "Python" ([sds#765](https://github.com/Morrison-Lab/sds/issues/765)),
and adds the LaTeX definitions it needs to the preamble.
It runs after Quarto's own filters, so a site lists it by path under its `pdf` format:

```yaml
format:
  pdf:
    filters:
      - at: post-render
        path: _extensions/Morrison-Lab/qwx/breakable-code-figures.lua
```

`drop-blank-slides.lua` drops the slide breaks that would make a blank slide in a reveal.js deck
([qwx#48](https://github.com/Morrison-Lab/qwx/issues/48)):
two breaks in a row, or a slide that holds only blocks that print nothing, such as macros, a style sheet, an empty anchor, or speaker notes.
It keeps those blocks and moves them to the next slide, so a link to an anchor still works.
It must run after every slide break is resolved, so a site lists it by path, last:

```yaml
filters:
  - at: post-quarto
    path: _extensions/Morrison-Lab/qwx/drop-blank-slides.lua
```

It is written for decks that set `shift-heading-level-by: 1` and `slide-level: 2`, as the qwt template does.

`watch-callouts.lua` makes each Watch (`.videos`) and Read (`.reading`) callout foldable and gives it an anchor id ([qwx#12](https://github.com/Morrison-Lab/qwx/issues/12)).
It must run before coatless-quarto/custom-callout, which turns the div into a callout and drops its id, so a site lists it by path just before that extension's filters:

```yaml
format:
  html:
    filters:
      - _extensions/Morrison-Lab/qwx/watch-callouts.lua
      - _extensions/coatless-quarto/custom-callout/customcallout.lua
```

`example.qmd` renders with the extension and is published as this repository's site.

## Repository structure

```text
.
├── _extensions/
│   └── qwx/
│       ├── _extension.yml    # Extension metadata
│       ├── cross-site-xrefs.lua  # @mcs:id links to other notes sites
│       ├── cross-page-refs.lua   # @id links across pages of one site
│       ├── math-xrefs.lua       # @id inside a formula
│       ├── a11y.lua              # attaches a11y.css and a11y.js (HTML)
│       ├── fit-equations.lua     # wide display equations (PDF)
│       ├── handout-numbers.lua   # theorem numbers through the whole page (PDF)
│       ├── handout-symbols.lua   # characters the PDF font lacks, such as ϙ
│       ├── apostrophes.lua       # apostrophes after links and other markup
│       ├── collapse-all.lua      # the collapse-all button (HTML)
│       ├── zoom-equations.lua    # zoomable display equations (HTML)
│       ├── slide-room.lua        # room below a scrolling slide (revealjs)
│       ├── version.lua           # the qwx version, shared by the filters above; not a filter
│       ├── label-first.lua       # PDF only; listed by path, not here
│       ├── breakable-code-figures.lua  # PDF only; listed by path, not here
│       ├── drop-blank-slides.lua  # revealjs only; listed by path, not here
│       └── watch-callouts.lua    # Watch/Read callouts; listed by path, not here
├── example.qmd               # Example page rendered with the extension
├── _quarto.yml               # Quarto project settings
├── AGENTS.md                 # Instructions for agents working here
└── README.md
```

## Continuous integration

- `check-repo-hygiene.yml` runs gha's repository-hygiene suite on every push to `main` and every pull request: junk files, committed secrets, non-standard characters, new line breaks, typos, and YAML, workflow and Markdown lint.
  See the [gha documentation](https://github.com/Morrison-Lab/gha#readme) for the inputs that turn each check off or tune it.
- `content-checks.yml` runs gha's content checks on the lines a pull request adds to this repository's own documentation and code, but not to the example site or the tests.
  `.github/content-checks.yml` holds their settings.
- `claude.yml` answers `@claude` mentions from trusted users, and `claude-code-review.yml` reviews each pull request.
- `preview.yml` and `preview-deploy.yml` publish a preview of each pull request, and `publish.yml` publishes `main`.
- `.github/dependabot.yml` opens a weekly pull request when a pinned action or reusable workflow has a newer release.

## Merge checks

- `annotation-gate.yml` re-checks every workflow run on a commit when one finishes and posts one `annotation-gate` check run.
  That check fails on any error, warning or notice annotation, even when the job that wrote it passed.
- `check-merge-drops.yml` fails when a merge commit silently dropped lines either side added since the merge base.
- The `main` branch ruleset (`.github/rulesets/main.json`) requires a pull request and blocks force pushes and deletion.

## Resources

- [Quarto extensions](https://quarto.org/docs/extensions/)
- [Quarto filters](https://quarto.org/docs/extensions/filters.html)
- [Quarto Lua API](https://quarto.org/docs/extensions/lua-api.html)

## Examples

`example.qmd`, `other.qmd`, `renamed.qmd`, `otherformat.qmd` and `excluded.qmd` exercise `cross-site-xrefs.lua` and `cross-page-refs.lua`, and `tests/check.sh` asserts the cross-page cases and the cross-site link to an id that moved to a `fallback-sites` site.
The formulas after them exercise `math-xrefs.lua`, which `tests/check.sh` asserts in HTML and in LaTeX.
The accessibility cases at the end of `example.qmd` are asserted by `tests/check-a11y.js`, which `tests/check.sh` runs and which needs Node and Playwright.
`tests/check-collapse-all.js`, which needs the same two, asserts the collapse-all button on that page.
`tests/check-zoom-equations.js`, which needs the same two, asserts the zoomable equations on that page.
`tests/check-slide-room.js`, which needs the same two, asserts `slide-room.lua` on `tests/slide-room.qmd`.
`tests/check-handout-links.py` renders a small site of its own and asserts the full addresses in a handout.
`label-first.lua` has no example, because it only acts on PDF output of a callout split across pages.
`breakable-code-figures.lua` acts only on PDF output too:
`tests/check-code-figures.py`, which `tests/check.sh` runs, renders its cases to LaTeX and asserts them.
`fit-equations.lua` acts only on PDF output as well:
`tests/check-fit-equations.py`, which `tests/check.sh` runs and which needs LaTeX and `pdftotext`, renders its cases to PDF and asserts them.
`tests/check-handout-numbers.py` does the same for `handout-numbers.lua`,
and `tests/check-handout-symbols.py` for `handout-symbols.lua`.
`tests/check-blank-slides.py`, which `tests/check.sh` runs, renders `tests/blank-slides.qmd` once with `drop-blank-slides.lua` and once without it.
It checks that the filter leaves no blank slide and loses no content.
The Watch and Read boxes at the end of `example.qmd` exercise `watch-callouts.lua`, and `tests/check.sh` asserts their anchors and folding.
