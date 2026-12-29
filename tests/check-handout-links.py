#!/usr/bin/env python3
"""Self-test for the handout links of cross-page-refs.lua.

A handout is read away from its site, so each link to another page or file of
the site must carry its full address. This renders a small site as LaTeX, which
is what the PDF is made from, and as a web page, where those links stay relative.
As a control, the site without its `site-url` must keep the source paths,
or the first check could not fail.

    python3 tests/check-handout-links.py
"""
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

FILTERS = Path(__file__).resolve().parents[1] / "_extensions" / "qwx"
SITE = "https://example.org/notes/"

CONFIG = """project:
  type: website
  render:
    - "*.qmd"
    - "chapters/*.qmd"
    - "!draft.qmd"
website:
  title: t
{site}
filters: [cross-page-refs.lua, math-xrefs.lua]
"""

# A name for each link, its target in the source, and its target in the handout.
LINKS = {
    "page and id": ("../other.qmd#def-gear", SITE + "other.html#def-gear"),
    "page alone": ("../other.qmd", SITE + "other.html"),
    "auto heading id": ("../other.qmd#a-heading", SITE + "other.html#a-heading"),
    "renamed page": ("../renamed.qmd#def-cam", SITE + "custom.html#def-cam"),
    "same folder": ("near.qmd#def-near", SITE + "chapters/near.html#def-near"),
    "data file": ("data/x.csv", SITE + "chapters/data/x.csv"),
    "folder": ("../demo/", SITE + "demo/"),
    "from the site root": ("/other.qmd#def-gear", SITE + "other.html#def-gear"),
    "query": ("../other.qmd?q=gear#def-gear", SITE + "other.html?q=gear#def-gear"),
    "excluded page": ("../draft.qmd", "../draft.qmd"),
    "web address": ("https://example.com/a.qmd#b", "https://example.com/a.qmd#b"),
    "mail address": ("mailto:a@example.com", "mailto:a@example.com"),
    "missing page": ("../missing.qmd#def-none", "../missing.qmd#def-none"),
}

# What a site's own filter leaves for math-xrefs.lua: the label and the link of
# a result on another page, cited in a formula.
MATH_TARGET = """page-xrefs-math:
  thm-far:
    label: "Theorem 3"
    url: "../other.qmd#def-gear"
"""
MATH = "$$a = b \\quad \\text{(@thm-far)}$$\n\n"

FILES = {
    "draft.qmd": "---\ntitle: d\n---\n\nNot published.\n",
    "other.qmd": "---\ntitle: o\n---\n\n::: {#def-gear}\n\nA **gear**.\n\n:::\n\n# A heading\n",
    "renamed.qmd": "---\ntitle: r\nformat:\n  html:\n    output-file: custom.html\n---\n\n"
                   "::: {#def-cam}\n\nA **cam**.\n\n:::\n",
    "chapters/near.qmd": "---\ntitle: n\n---\n\n::: {#def-near}\n\nA **near** thing.\n\n:::\n",
    "chapters/page.qmd": "---\ntitle: p\n" + MATH_TARGET + "---\n\n" + MATH + "::: {#def-here}\n\nIn a div, [in a div](near.qmd#def-near).\n\n:::\n\n"
                         "[own page](page.qmd#def-here)\n\n"
                         + "\n\n".join(f"[{name}]({source})" for name, (source, _) in LINKS.items())
                         + "\n",
}


def render(site_url, to, output):
    """Render chapters/page.qmd of the small site, and return the text of `output`."""
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        for name in ("cross-page-refs.lua", "math-xrefs.lua"):
            shutil.copy(FILTERS / name, folder)
        line = f"  site-url: {site_url}" if site_url else ""
        (folder / "_quarto.yml").write_text(CONFIG.format(site=line), encoding="utf-8")
        for name, text in FILES.items():
            (folder / name).parent.mkdir(exist_ok=True)
            (folder / name).write_text(text, encoding="utf-8")
        command = ["quarto", "render", "chapters/page.qmd", "--to", to]
        done = subprocess.run(command, cwd=folder, capture_output=True, text=True, check=False)
        if done.returncode != 0:
            sys.exit(f"FAIL: the page did not render to {to}\n{done.stderr[-3000:]}")
        return (folder / "_site" / "chapters" / output).read_text(encoding="utf-8")


def latex_links(tex):
    """The target of each named link in a LaTeX file."""
    pairs = re.findall(r"\\(?:href|hyperref)[{\[]([^}\]]+)[}\]]\{([^}]+)\}", tex)
    return {" ".join(name.split()): target.replace("\\#", "#") for target, name in pairs}


def main():
    """Compare the links of the three renders with the ones expected."""
    with ThreadPoolExecutor() as pool:
        # With a YAML anchor's name before the address, as lds writes it.
        handout = pool.submit(render, f"&site-url {SITE}", "latex", "page.tex")
        page = pool.submit(render, SITE, "html", "page.html")
        control = pool.submit(render, None, "latex", "page.tex")
    found = latex_links(handout.result())
    expected = {name: target for name, (_, target) in LINKS.items()}
    expected["in a div"] = SITE + "chapters/near.html#def-near"
    expected["own page"] = "def-here"
    problems = [
        f"{name}: {found.get(name)} instead of {target}"
        for name, target in expected.items() if found.get(name) != target
    ]
    if "\\href{" + SITE + "other.html\\#def-gear}{\\text{Theorem 3}}" not in handout.result():
        problems.append("a link in a formula has no full address")
    if "\\href{../other.html#def-gear}{\\text{Theorem 3}}" not in page.result():
        problems.append("a link in a formula on the web page is no longer relative")
    if 'href="../other.html#def-gear"' not in page.result():
        problems.append("a link on the web page is no longer relative")
    if latex_links(control.result()).get("page alone") != "../other.qmd":
        problems.append("the control site, with no site-url, has a changed link")
    if problems:
        sys.exit("FAIL: handout links\n" + "\n".join(problems))
    print(f"ok: {len(expected)} handout links, and one in a formula")


if __name__ == "__main__":
    main()
