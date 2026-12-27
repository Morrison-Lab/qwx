#!/usr/bin/env python3
"""Self-test for handout-numbers.lua.

Renders one page as a PDF with the filter, then checks that:

- each type of div counts 1, 2, ... across sections, and a citation prints the same number;
- a site's own copy of the same LaTeX in its header does no harm;
- `qwx-handout-numbers: false` turns the filter off;
- a document class with chapters counts through the page too;
- a page that sets the `crossref` option `chapters` is left alone, and so is a book.

As a control, the same page without the filter must restart its counts,
or the first check could not fail.

    python3 tests/check-handout-numbers.py
"""
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

FILTER = Path(__file__).resolve().parents[1] / "_extensions" / "qwx" / "handout-numbers.lua"

HEAD = """---
title: "t"
format:
  pdf:
    documentclass: CLASS
OPTIONS---

"""

PREFIXES = {
    "thm": "Theorem", "lem": "Lemma", "cor": "Corollary", "prp": "Proposition",
    "cnj": "Conjecture", "def": "Definition", "exm": "Example", "exr": "Exercise",
    "rem": "Remark", "sol": "Solution",
}

USE_FILTER = "filters: [handout-numbers.lua]\n"

CHAPTERS = "crossref:\n  chapters: true\n"

BOOK = """project:
  type: book
book:
  title: T
  chapters: [index.qmd, one.qmd]
format: pdf
filters: [handout-numbers.lua]
"""

OWN_COPY = r"""header-includes: |
  \makeatletter
  \AtBeginDocument{%
    \@for\thm:=theorem,definition\do{%
      \@ifundefined{c@\thm}{}{\counterwithout{\thm}{section}}}}
  \makeatother
"""


def body():
    """Two sections, each with one div of every type, then a citation of each second div."""
    parts = []
    for section in (1, 2):
        parts.append(f"# Section {section}\n")
        for prefix in PREFIXES:
            parts.append(f"::: {{#{prefix}-s{section}}}\n\nBody.\n\n:::\n")
    parts.append("# Citations\n")
    parts.extend(f"Cites @{prefix}-s2.\n" for prefix in PREFIXES)
    return "\n".join(parts)


def pdf_text(files, output):
    """Render these files as one Quarto project folder and return the text of its PDF."""
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        shutil.copy(FILTER, folder)
        for name, text in files.items():
            (folder / name).write_text(text, encoding="utf-8")
        command = ["quarto", "render", "--to", "pdf"]
        done = subprocess.run(command, cwd=folder, capture_output=True, text=True, check=False)
        if done.returncode != 0:
            sys.exit(f"FAIL: the PDF did not render\n{done.stderr[-3000:]}")
        done = subprocess.run(
            ["pdftotext", "-layout", output, "-"],
            cwd=folder, capture_output=True, text=True, check=True,
        )
    return done.stdout


def render(options, documentclass="scrartcl"):
    """The text of the page rendered with these front matter lines."""
    head = HEAD.replace("CLASS", documentclass).replace("OPTIONS", options)
    files = {"_quarto.yml": "project:\n  type: default\n", "doc.qmd": head + body()}
    return pdf_text(files, "doc.pdf")


def render_book():
    """The text of a book whose second chapter holds the page's divs."""
    files = {"_quarto.yml": BOOK, "index.qmd": "# Preface\n", "one.qmd": body()}
    return pdf_text(files, "_book/T.pdf")


def numbers(text, name):
    """The numbers printed after this type's name, the two divs first and then the citation."""
    return re.findall(rf"{name}\s+([\d.]*\d)", text)


def misnumbered(text):
    """The types whose divs and citation do not print 1, 2 and 2."""
    found = {name: numbers(text, name) for name in PREFIXES.values()}
    return {name: seen for name, seen in found.items() if seen != ["1", "2", "2"]}


CASES = {
    "filter": (USE_FILTER,),
    "control": ("",),
    "own copy": (USE_FILTER + OWN_COPY,),
    "off": (USE_FILTER + "qwx-handout-numbers: false\n",),
    "class with chapters": (USE_FILTER, "scrreprt"),
    "crossref chapters": (USE_FILTER + CHAPTERS, "scrreprt"),
    "crossref chapters, control": (CHAPTERS, "scrreprt"),
}


def main():
    with ThreadPoolExecutor(max_workers=3) as pool:
        book = pool.submit(render_book)
        texts = dict(zip(CASES, pool.map(lambda case: render(*case), CASES.values())))
        book_definitions = numbers(book.result(), "Definition")

    failures = []
    for case in ("filter", "own copy", "class with chapters"):
        wrong = misnumbered(texts[case])
        if wrong:
            failures.append(f"{case}: not numbered 1, 2 through the page: {wrong}")
    for case in ("control", "off"):
        if len(misnumbered(texts[case])) != len(PREFIXES):
            failures.append(f"{case}: expected every count to restart in each section")
    if texts["crossref chapters"] != texts["crossref chapters, control"]:
        failures.append("crossref chapters: the filter changed the numbers")
    if not book_definitions or any("." not in number for number in book_definitions):
        failures.append(f"a book: expected numbers within a chapter, got {book_definitions}")

    if failures:
        sys.exit("\n".join(f"FAIL: {failure}" for failure in failures))
    print("ok: handout numbers")


if __name__ == "__main__":
    main()
