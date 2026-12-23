#!/usr/bin/env python3
"""Self-test for breakable-code-figures.lua.

The filter matches the raw LaTeX that Quarto writes for each figure,
so a Quarto release that writes it differently would turn the filter
into a silent no-op, and code-bearing figures would run off the page
again (Morrison-Lab/lds#2471).

Renders a small document through `quarto render --to latex` with the filter
and checks that:

- the preamble defines the two environments and loads `needspace`;
- a figure whose div holds a code block becomes a `codefigure`,
  with `\\needspace` before each heading and `\\nopagebreak` before its caption;
- a figure with no code keeps its `figure` environment;
- a data div (a `datasetfloat`) becomes a `codedataset` (Morrison-Lab/lds#3160);
- each tab heading of a tabset outside a figure, here in a solution box,
  also gets `\\needspace` (Morrison-Lab/lds#2495);
- each tab heading prints without a section number (Morrison-Lab/sds#765).

The code blocks are plain fences, so no engine runs.

    python3 tests/check-code-figures.py
"""
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

FILTER = Path(__file__).resolve().parents[1] / "_extensions" / "qwx" / "breakable-code-figures.lua"

DOC = """---
title: "t"
format:
  latex:
    fig-pos: H
    number-sections: true
    filters:
      - path: breakable-code-figures.lua
        at: post-render
crossref:
  custom:
    - kind: float
      key: dat
      latex-env: datasetfloat
      reference-prefix: Dataset
---

::: {#dat-cars}
A data div, with its preview inside it.

```r
head(cars)
```

The cars data
:::

::: {#fig-code}

::: {.panel-tabset group="language"}

### R

```r
plot(1:10)
```

![](a.png){#fig-code-r}

### Python

```python
plt.plot(range(10))
```

![](b.png){#fig-code-py}

:::

A figure that shows its code.

:::

::: {#fig-plain}

![](c.png)

A figure with no code.

:::

See @fig-code, @fig-plain and @dat-cars.

::: {.callout-note}
## Solution

::: {.panel-tabset group="language"}

### R

```r
x <- 1
```

### Python

```python
x = 1
```

:::
:::
"""


def body_of(tex, env):
    match = re.search(r"\\begin\{" + env + r"\}(.*?)\\end\{" + env + r"\}", tex, re.S)
    assert match, f"no {env} environment in:\n{tex}"
    return match.group(1)


def main():
    if shutil.which("quarto") is None:
        sys.exit("quarto is not on PATH; install it to run this test")
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        shutil.copy(FILTER, work / FILTER.name)
        (work / "t.qmd").write_text(DOC, encoding="utf-8")
        run = subprocess.run(
            ["quarto", "render", "t.qmd", "--to", "latex"],
            cwd=work, capture_output=True, text=True,
        )
        assert run.returncode == 0, run.stderr
        whole = (work / "t.tex").read_text(encoding="utf-8")

    preamble, tex = whole.split(r"\begin{document}", 1)
    for env in ("codefigure", "codedataset"):
        assert rf"\newenvironment{{{env}}}" in preamble, f"the preamble does not define {env}"
    assert re.search(r"\\usepackage(\[\])?\{needspace\}", preamble), "the preamble does not load needspace"

    # The filter redefines Shaded only where the template has already defined it.
    defined = preamble.find(r"\newenvironment{Shaded}")
    redefined = preamble.find(r"\renewenvironment{Shaded}")
    assert 0 <= defined < redefined, "the preamble does not redefine Shaded after defining it"

    assert tex.count(r"\begin{codefigure}") == 1, "the code figure was not converted"
    assert tex.count(r"\end{codefigure}") == 1, "codefigure is not closed"
    assert tex.count(r"\begin{figure}") == 1, "the figure without code was changed"

    code = body_of(tex, "codefigure")
    assert code.count(r"\begin{Highlighting}") == 2, "the code figure lost its code"
    headings = re.findall(r"\\needspace\{10\\baselineskip\}\s*\\[a-z]*section\*", code)
    assert len(headings) == 2, f"expected \\needspace before 2 unnumbered headings, got {len(headings)}"
    assert code.count(r"\needspace") == 2, "a heading in the code figure got more than one \\needspace"
    assert re.search(r"\\nopagebreak\s*\\caption", code), "no \\nopagebreak before the caption"
    assert r"\label{fig-code}" in code, "the code figure lost its label"

    plain = body_of(tex, "figure")
    assert r"\label{fig-plain}" in plain, "the figure without code lost its label"
    assert r"\nopagebreak" not in plain and r"\needspace" not in plain

    assert r"\begin{datasetfloat}" not in tex, "the data div is still a float"
    data = body_of(tex, "codedataset")
    assert r"\label{dat-cars}" in data, "the data div lost its label"
    assert re.search(r"\\nopagebreak\s*\\caption", data), "no \\nopagebreak before the data div's caption"

    # The tabset in the solution box, outside any figure (Morrison-Lab/lds#2495).
    after = tex.split(r"\end{codedataset}")[-1].split(r"\end{codefigure}")[-1]
    tab_headings = re.findall(r"\\needspace\{10\\baselineskip\}\s*\\[a-z]*section\*", after)
    assert len(tab_headings) == 2, f"expected \\needspace before the 2 unnumbered tab headings outside a figure, got {len(tab_headings)}"

    print("ok: breakable-code-figures.lua")
    return 0


if __name__ == "__main__":
    sys.exit(main())
