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
It is to be the canonical source of their shared Lua filters and Racket engine,
which have not moved here yet.
For now the extension is a scaffold with a no-op entry filter.
`quarto add` vendors a copy into each site at `_extensions/Morrison-Lab/qwx/`,
and the site commits that copy.
Fix a shared filter here and update the sites' copies with `quarto update`;
an edit made only in a site's copy is lost at its next update.

- `_extensions/qwx/` in this repository is what `quarto add` installs.
  Everything a site needs must live under it, and `_extension.yml` must list each filter.
- `example.qmd` exercises the extension; add a case to it for each filter or feature you add.
- Build and test: `quarto render` from the repository root renders `example.qmd` to `_site/index.html`.
  Check the rendered page, not only the exit code.
- Bump `version` in `_extension.yml` in any PR that changes what a site installs.
