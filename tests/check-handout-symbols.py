#!/usr/bin/env python3
"""Self-test for handout-symbols.lua.

Renders one page as a PDF with the filter, then checks that:

- each character in `SYMBOLS` prints in text, bold, italics, a heading, math, and code;
- they print in a code block that is the first place to use them;
- a folder tree in a code block keeps its lines, and its columns stay aligned;
- a narrow no-break space in a code block does not count as a lost character,
  and neither does an emoji mark under XeLaTeX (LuaLaTeX drops that mark by itself);
- a site's own header that defines the same characters does no harm;
- `qwx-handout-symbols: false` turns the filter off;
- `qwx-handout-symbols: strict` keeps those symbols, and stops the build at another lost character;
- a page rendered by pdfLaTeX, which the filter does not cover, still renders.

As a control, the same page without the filter must lose the characters,
or the first check could not fail.

    python3 tests/check-handout-symbols.py
"""
import sys
import unicodedata
from concurrent.futures import ThreadPoolExecutor

from handout_pdf import pdf_text

FILTER = "handout-symbols.lua"

HEAD = """---
title: "t"
format:
  pdf:
    pdf-engine: ENGINE
    papersize: a3
OPTIONS---

"""

# The character on the page, and the text that the PDF holds for it after NFKC.
# ✅ and ❌ are drawn as a check mark and a cross.
# ⚠, the faces, and the robot are icons whose font gives them names.
PRINTED = {
    **{symbol: symbol for symbol in "ϙϘβλμν≤≥≠≈∘⌘─│┌┐└┘├┤┬┴┼"},
    "ℕ": "N",
    "ℍ": "H",
    "✅": "✓",
    "❌": "✗",
    "⚠": "Exclamation-Triangle",
    "😊": "SMILE",
    "😞": "Frown",
    "🤖": "ROBOT",
}
SYMBOLS = "".join(PRINTED)

# Each line of the page starts with its name, so that a failure can say which one lost a symbol.
BODY = f"""# Heading {SYMBOLS}

Text {SYMBOLS}

**Bold {SYMBOLS}**

*Italic {SYMBOLS}*

Macro $\\text{{{SYMBOLS}}}$

Math ${SYMBOLS}$

`Inline {SYMBOLS}`

```r
Block <- "{SYMBOLS}"
```
"""

LINES = ("Heading", "Text", "Bold", "Italic", "Macro", "Math", "Inline", "Block")

USE_FILTER = "filters: [handout-symbols.lua]\n"

# What rme's own header does.
OWN_HEADER = r"""header-includes: |
  \usepackage{fontspec}
  \usepackage{newunicodechar}
  \newfontfamily{\koppafont}{NewCM10-Regular.otf}
  \newunicodechar{ϙ}{{\koppafont\symbol{"03D9}}}
  \newunicodechar{β}{\ensuremath{\beta}}
"""

STRICT = "qwx-handout-symbols: strict\n"

# Latin Modern has no Japanese, and the filter does not supply any.
OTHER_LOST = "Plain text \u65e5.\n"

# Pandoc itself turns this space into LaTeX's `\,` outside code blocks.
NARROW_SPACE = "```\n5\u202fkm\n```\n"
EMOJI_MARK = "Mark \u26a0\ufe0f.\n"

# Every comment starts in the same column.
TREE = """```
project/
├── R/          # one
│   └── a.R     # two
└── tests/      # three
```
"""

CASES = {
    "filter": (USE_FILTER, BODY),
    "control": ("", BODY),
    "own header": (USE_FILTER + OWN_HEADER, BODY),
    "off": (USE_FILTER + "qwx-handout-symbols: false\n", BODY),
    "strict": (USE_FILTER + STRICT, BODY),
    "pdflatex": (USE_FILTER, "Plain text.\n", "pdflatex"),
    "tree": (USE_FILTER + STRICT, TREE),
    "code first": (USE_FILTER + STRICT, f"```\nBlock {SYMBOLS}\n```\n"),
}


def render(options, body, engine="lualatex"):
    """The text of the page rendered with these front matter lines."""
    head = HEAD.replace("ENGINE", engine).replace("OPTIONS", options)
    files = {"_quarto.yml": "project:\n  type: default\n", "doc.qmd": head + body}
    # Math letters have code points of their own, which NFKC turns back into plain ones.
    return unicodedata.normalize("NFKC", pdf_text(FILTER, files, "doc.pdf"))


def builds(options, body, engine="lualatex"):
    """Whether a page renders."""
    try:
        render(options, body, engine)
    except SystemExit:
        return False
    return True


def lost(text):
    """The symbols missing from each line of the page."""
    printed = {name: "" for name in LINES}
    for line in text.splitlines():
        for name in LINES:
            if line.strip().startswith(name):
                printed[name] = line.strip().removeprefix(name)
    missing = {name: [s for s in SYMBOLS if PRINTED[s] not in line] for name, line in printed.items()}
    return {name: symbols for name, symbols in missing.items() if symbols}


def tree_holds(text):
    """Whether the folder tree has its lines, and its comments in one column."""
    rows = [line for line in text.splitlines() if "# " in line]
    starts = [row.split()[0] for row in rows]
    return starts == ["├──", "│", "└──"] and len({row.index("# ") for row in rows}) == 1


def main():
    with ThreadPoolExecutor(max_workers=3) as pool:
        texts = dict(zip(CASES, pool.map(lambda case: render(*case), CASES.values())))

    failures = []
    for case in ("filter", "own header", "strict"):
        if lost(texts[case]):
            failures.append(f"{case}: symbols missing from the PDF: {lost(texts[case])}")
    for case in ("control", "off"):
        if lost(texts[case]).get("Text") != list(SYMBOLS):
            failures.append(f"{case}: expected the text to lose every symbol")
    if not builds(USE_FILTER, OTHER_LOST):
        failures.append("another lost character stopped the build without `strict`")
    if builds(USE_FILTER + STRICT, OTHER_LOST):
        failures.append("strict: another lost character did not stop the build")
    if not builds(USE_FILTER + STRICT, NARROW_SPACE):
        failures.append("strict: a narrow space in a code block stopped the build")
    if not builds(USE_FILTER + STRICT, EMOJI_MARK, "xelatex"):
        failures.append("strict: an emoji mark stopped the XeLaTeX build")
    code_first = [line.strip() for line in texts["code first"].splitlines() if line.strip()]
    if code_first[1:] != ["Block " + "".join(PRINTED.values()), "1"]:
        failures.append(f"code first: {code_first[:9]}")
    if not tree_holds(texts["tree"]):
        failures.append(f"tree: lines lost or columns moved:\n{texts['tree']}")
    if "Plain text." not in texts["pdflatex"]:
        failures.append("pdflatex: the page lost its text")

    if failures:
        sys.exit("\n".join(f"FAIL: {failure}" for failure in failures))
    print("ok: handout symbols")


if __name__ == "__main__":
    main()
