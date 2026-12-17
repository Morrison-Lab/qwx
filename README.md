# qwx

qwx ("qwt extension") is a [Quarto](https://quarto.org/) extension
that will hold what the lab's notes sites share:
the Lua filters, and the engine that runs Racket code chunks,
and later the shared theme and page scripts
([qwt#202](https://github.com/Morrison-Lab/qwt/issues/202)).
So far it holds `cross-site-xrefs.lua`, `cross-page-refs.lua` and `label-first.lua`;
the Racket engine has not moved here yet.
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

That runs `cross-site-xrefs.lua` and then `cross-page-refs.lua`.
`label-first.lua` runs after Quarto's own filters and only in PDF output, which an extension's `_extension.yml` can request only in an object form that Quarto before 1.10 rejects (the extension supports `>=1.4.0`), so a site lists it by path:

```yaml
filters:
  - at: post-render
    path: _extensions/Morrison-Lab/qwx/label-first.lua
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
│       └── label-first.lua       # PDF only; listed by path, not here
├── example.qmd               # Example page rendered with the extension
├── _quarto.yml               # Quarto project settings
├── AGENTS.md                 # Instructions for agents working here
└── README.md
```

## Continuous integration

- `check-repo-hygiene.yml` runs gha's repository-hygiene suite on every push to `main` and every pull request: junk files, committed secrets, non-standard characters, new line breaks, typos, and YAML, workflow and Markdown lint.
  See the [gha documentation](https://github.com/Morrison-Lab/gha#readme) for the inputs that turn each check off or tune it.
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

`example.qmd`, `other.qmd`, `renamed.qmd`, `otherformat.qmd` and `excluded.qmd` exercise `cross-site-xrefs.lua` and `cross-page-refs.lua`, and `tests/check.sh` asserts the cross-page cases.
`label-first.lua` has no example, because it only acts on PDF output of a callout split across pages.
