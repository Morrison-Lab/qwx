"""Render a small page to PDF and read its text, for the tests of the handout filters."""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

FILTERS = Path(__file__).resolve().parents[1] / "_extensions" / "qwx"


def pdf_text(filter_name, files, output):
    """Render these files, beside one of qwx's filters, as one Quarto project folder.

    Return the text of the PDF.
    """
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        shutil.copy(FILTERS / filter_name, folder)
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
