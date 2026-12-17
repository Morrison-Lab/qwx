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
It is the one home for their shared Lua filters and Racket engine;
a site keeps no copy of its own, so fix a shared filter here, not in a site.

- `_extensions/qwx/` is what `quarto add` installs.
  Everything a site needs must live under it, and `_extension.yml` must list each filter.
- `example.qmd` exercises the extension; add a case to it for each filter or feature you add.
- Build and test: `quarto render` from the repository root renders `example.qmd` to `_site/index.html`.
  Check the rendered page, not only the exit code.
- Bump `version` in `_extension.yml` in any PR that changes what a site installs.
