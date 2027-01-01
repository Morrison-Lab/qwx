#!/usr/bin/env python3
"""Render tests/blank-slides.qmd with and without drop-blank-slides.lua and check its slides.

The render without the filter shows that the deck has blank slides to drop.
"""

import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
FILTER = HERE.parent / "_extensions" / "qwx" / "drop-blank-slides.lua"
FILTER_ENTRY = f"filters:\n  - at: post-quarto\n    path: {FILTER.name}\n"

SLIDE = re.compile(r"<section\b(?P<attrs>[^>]*)>(?P<body>.*?)</section>", re.DOTALL)
# What a blank slide may hold: comments, style sheets, speaker notes, and wrappers with no class.
PRINTS_NOTHING = re.compile(
    r"<!--.*?-->"
    r"|<style\b.*?</style>"
    r'|<aside class="[^"]*\bnotes\b[^"]*".*?</aside>'
    r'|</?(?:p|span|div)(?: id="[^"]*")?>'
    r"|\s+",
    re.DOTALL,
)


def slides(name, extra_yaml, shift=1):
    """Render the deck in a new folder and return the HTML of each slide after the title slide."""
    source = (HERE / "blank-slides.qmd").read_text(encoding="utf-8")
    source = source.replace("shift-heading-level-by: 1", f"shift-heading-level-by: {shift}")
    with tempfile.TemporaryDirectory() as folder:
        page = Path(folder) / f"{name}.qmd"
        page.write_text(source.replace("---\n", f"---\n{extra_yaml}", 1), encoding="utf-8")
        shutil.copy(FILTER, folder)
        render = subprocess.run(
            ["quarto", "render", page.name], cwd=folder, capture_output=True, encoding="utf-8"
        )
        if render.returncode:
            sys.exit(f"FAIL: {name} did not render\n{render.stderr}")
        html = page.with_suffix(".html").read_text(encoding="utf-8")
    return [m["body"] for m in SLIDE.finditer(html) if "title-slide" not in m["attrs"]]


def is_blank(slide):
    return not PRINTS_NOTHING.sub("", slide)


def check(condition, message):
    if not condition:
        sys.exit(f"FAIL: {message}")


without = slides("without", "")
check(sum(map(is_blank, without)) >= 4, "the deck has too few blank slides without the filter")

kept = slides("with", FILTER_ENTRY)
blank = [n for n, slide in enumerate(kept, 1) if is_blank(slide)]
check(not blank, f"blank slides at {blank}")

# Each slide, by a text or an attribute that only it holds.
expected = [
    "Two breaks in a row</h2>",
    "After two breaks.",
    "After an anchor.",
    "After notes, a macro, and a comment.",
    "After a style sheet.",
    "A heading after an anchor</h2>",
    'class="styled"',
    "After an empty box with a class.",
    "A second-level heading after an anchor</h3>",
    "A heading with another right below</h2>",
]
check(len(kept) == len(expected), f"{len(kept)} slides, not {len(expected)}")
for number, (slide, text) in enumerate(zip(kept, expected), 1):
    check(text in slide, f"slide {number} does not hold {text!r}")

check('id="anchor-alone"' in kept[2], "an anchor alone on a slide did not move to the next one")
check("Speaker notes alone." in kept[3], "speaker notes alone on a slide did not move to the next one")
check(".styled {" in kept[0], "a style sheet before the first heading was lost")
check(".alone {" in kept[4], "a style sheet alone on a slide did not move to the next one")
check('id="anchor-before-heading"' in kept[5], "an anchor before a heading did not move to its slide")
check('id="anchor-before-second-level"' in kept[-2], "an anchor before a second-level heading was lost")
check('id="anchor-before-two-headings"' in kept[-1], "an anchor before two headings was lost")
check('id="anchor-at-end"' in kept[-1], "an anchor at the end was lost")

# Without the heading shift, a second-level heading starts a slide of its own.
unshifted = slides("unshifted", FILTER_ENTRY, shift=0)
blank = [n for n, slide in enumerate(unshifted, 1) if is_blank(slide)]
check(not blank, f"blank slides at {blank} in a deck without the heading shift")
for heading, anchor in [
    ("A second-level heading after an anchor", "anchor-before-second-level"),
    ("The heading below", "anchor-before-two-headings"),
]:
    with_heading = [slide for slide in unshifted if f"{heading}</h2>" in slide]
    check(len(with_heading) == 1, f"{heading!r} does not start one slide")
    check(f'id="{anchor}"' in with_heading[0], f"#{anchor} did not move to the slide of {heading!r}")
print("ok")
