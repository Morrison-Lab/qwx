<!-- ai-config:begin (managed by Morrison-Lab/ai-config scripts/wire-repo-config.py) -->
## Cross-project agent rules (ai-config)

This repository follows the maintainer's cross-project agent rules in
[Morrison-Lab/ai-config](https://github.com/Morrison-Lab/ai-config).
If your harness has not already loaded them (Claude Code loads them through
the ai-config plugin), read
[AGENTS.md](https://github.com/Morrison-Lab/ai-config/blob/main/AGENTS.md)
before starting work, and follow it alongside this file.
This file's own instructions add to those rules, and win only where they are
more specific.

Also follow [*Principles of Scientific Computing*](https://morrison-lab.github.io/psc/)
(source: <https://github.com/Morrison-Lab/psc>) for code and, for prose,
[*Principles of Scientific Writing*](https://morrison-lab.github.io/psw/)
(source: <https://github.com/Morrison-Lab/psw>).
<!-- ai-config:end -->

## This repository

qwx is the Quarto extension that the lab's notes sites (built from
[qwt](https://github.com/Morrison-Lab/qwt)) install with `quarto add Morrison-Lab/qwx`.
It is the canonical source of their shared Lua filters:
`cross-site-xrefs.lua`, `cross-page-refs.lua`, `math-xrefs.lua`, `a11y.lua`, `fit-equations.lua`, `handout-numbers.lua`, `handout-symbols.lua`, `apostrophes.lua`, `collapse-all.lua`, `zoom-equations.lua`, `slide-room.lua`, `label-first.lua`, `breakable-code-figures.lua`, `drop-blank-slides.lua`, and `watch-callouts.lua`.
Three of them (`a11y`, `collapse-all`, `zoom-equations`) come with a `.css` file and a `.js` file of the same name.
`version.lua` is not a filter: the filters load it to read the version from `_extension.yml`, so do not list it there, and do not delete it.
`slide-room` comes with a `.js` file only.
The Racket engine lives in qwt, which syncs it to the sites ([qwt#257](https://github.com/Morrison-Lab/qwt/issues/257)).
`quarto add` vendors a copy into each site at `_extensions/Morrison-Lab/qwx/`,
and the site commits that copy.
Fix a shared filter here, and never update a site's copy by hand:
gha's [weekly file sync](https://github.com/Morrison-Lab/gha/pull/3147) opens the pull request in each site,
and an edit made only in a site's copy is lost at the next one.

- `_extensions/qwx/` in this repository is what `quarto add` installs.
  Everything a site needs must live under it, and `_extension.yml` must list each filter
  except one that has to run at `post-render` (`label-first.lua`, `breakable-code-figures.lua`): an object-form entry breaks Quarto before 1.10, so a site lists those by path.
  `drop-blank-slides.lua` runs at `post-quarto`, so a site lists it by path for the same reason.
  A filter that must run at a set place among a site's other filters (`watch-callouts.lua`, before custom-callout) is listed by path too.
- `example.qmd` exercises the extension; add a case to it for each filter or feature you add.
- Build and test: `quarto render` from the repository root renders `example.qmd` to `_site/index.html`.
  Check the rendered page, not only the exit code.
- Bump `version` in `_extension.yml` in any PR that changes what a site installs.
- `tests/check.sh` renders the example site and asserts what `cross-page-refs.lua`, `math-xrefs.lua`, and `watch-callouts.lua` did.
  Add an assertion for each rule you change, and run it before pushing.
  `.github/workflows/run-tests.yml` runs it on every pull request.
  `tests/check.sh` also runs `tests/check-code-figures.py`, which holds the cases for `breakable-code-figures.lua`,
  `tests/check-fit-equations.py` (LaTeX and `pdftotext`), which holds those for `fit-equations.lua`,
  `tests/check-handout-numbers.py` (the same two), which holds those for `handout-numbers.lua`,
  `tests/check-handout-symbols.py` (the same two), which holds those for `handout-symbols.lua`,
  `tests/check-handout-links.py`, which holds those for the links in a handout,
  `tests/check-blank-slides.py`, which holds those for `drop-blank-slides.lua`,
  and `tests/check-a11y.js` (Node and Playwright, which `npm ci --prefix tests` installs) on the accessibility cases;
  add a case there for each accessibility fix, and check the fix with axe-core on a live site in all four themes.
