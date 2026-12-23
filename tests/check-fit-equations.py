#!/usr/bin/env python3
"""Self-test for fit-equations.lua.

Renders a small PDF with the filter, then checks:

- no line of the document is overfull, though two of its derivations are too wide as written;
- a derivation that is too wide only because of its reasons keeps its size, with each reason under its step;
- a derivation that fits keeps each reason beside its step;
- a display whose steps alone are too wide is scaled to the line;
- text after the block and LaTeX comments inside it do not stop that;
- a display that numbers its own rows or holds `\\verb` is left alone;
- `qwx-fit-equations: false` turns the filter off.

As a control, the same document without the filter must have overfull lines,
or the first check could not fail.

    python3 tests/check-fit-equations.py
"""
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

FILTER = Path(__file__).resolve().parents[1] / "_extensions" / "qwx" / "fit-equations.lua"
LONG = r"\text{(a reason that is long enough to run well past the right margin)}"

DOC = r"""---
title: "t"
format:
  pdf:
    keep-tex: true
    geometry: [textwidth=300pt]
FILTERS---

Fits.

$$
\begin{aligned}
a &= b && \text{(short reason)}
\\&= c \& d && \text{(second reason)}
\end{aligned}
$$ {#eq-short}

Too wide with its reasons.

$$
\begin{aligned}
a + a + a + a &= \begin{cases} b & x \\ c & y \end{cases} && REASON
\\[2pt]&= c && REASON
\end{aligned}
$$ {#eq-reasons}

Too wide without them.

$$
x = WIDE
$$

Too wide, with a comment and a final period.

$$
\begin{aligned}
p &= q && REASON % a note & more
\end{aligned}.
$$

Verbatim, which cannot be boxed.

$$
v = \verb|w_1|
$$

Numbers its own row.

$$
x = y \tag{A}
$$

@eq-short and @eq-reasons.
""".replace("REASON", LONG).replace("WIDE", " + ".join(["y_{100}"] * 20))


def render(filters):
    """Return the TeX source, the overfull widths in points, and the PDF text."""
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        shutil.copy(FILTER, folder)
        (folder / "doc.qmd").write_text(DOC.replace("FILTERS", filters), encoding="utf-8")
        run = subprocess.run(
            ["quarto", "render", "doc.qmd", "--to", "pdf"], cwd=folder, capture_output=True, text=True
        )
        if run.returncode:
            sys.exit(f"render failed:\n{run.stderr[-3000:]}")
        source = (folder / "doc.tex").read_text(encoding="utf-8")
        subprocess.run(
            ["pdflatex", "-interaction=nonstopmode", "doc.tex"], cwd=folder, capture_output=True, check=False
        )
        log = (folder / "doc.log").read_text(encoding="utf-8", errors="replace")
        layout = subprocess.run(
            ["pdftotext", "-layout", "doc.pdf", "-"], cwd=folder, capture_output=True, text=True, check=True
        ).stdout
        return source, [float(w) for w in re.findall(r"Overfull \\hbox \(([\d.]+)pt", log)], layout


failures = []


def check(ok, message):
    if not ok:
        failures.append(message)


_, plain_overfull, _ = render("")
source, overfull, layout = render("filters: [fit-equations.lua]\n")

check(max(plain_overfull, default=0) > 5, f"control: nothing is overfull without the filter: {plain_overfull}")
check(not [w for w in overfull if w > 1], f"overfull lines with the filter: {overfull}")
check(source.count(r"\newcommand{\qwxfiteq}") == 1, r"the preamble does not define \qwxfiteq once")
check(source.count(r"\qwxfiteq{") == 4, "not every display was wrapped, or the tagged or verbatim one was")
check(re.search(r"=.*\(short reason\)", layout), "a reason that fits is not beside its step")
check(not re.search(r"=.*\(a reason that is long", layout), "a long reason is still beside its step")
check(layout.count("(a reason that is long enough to run well past the right margin)") == 3, "a long reason is cut or missing")
check("w_1" in layout, "a verbatim display was lost")
check("a note" not in source, "a LaTeX comment was kept inside a macro argument")
check("(A)" in layout, "a display with its own tag lost it")
check("(1)" in layout and "(2)" in layout, "a labelled equation lost its number")

off, _, _ = render("filters: [fit-equations.lua]\nqwx-fit-equations: false\n")
check("qwxfiteq" not in off, "qwx-fit-equations: false did not turn the filter off")

for failure in failures:
    print(f"FAIL: {failure}", file=sys.stderr)
if failures:
    print(layout, file=sys.stderr)
    sys.exit(1)
print("check-fit-equations: ok")
