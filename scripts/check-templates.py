#!/usr/bin/env python3
"""
scripts/check-templates.py

Fails when a committed .docx or .pptx template differs from what its build script makes now, so a
change to a script or to the tokens cannot leave the template behind. It builds each template into
a temporary folder and compares the parts inside the two zip files, not the files themselves: a
zip records when it was written, and so does docProps/core.xml.

Needs what the build scripts need: pip install -r scripts/requirements.txt
"""
import os
import re
import subprocess
import sys
import tempfile
import zipfile
from xml.etree import ElementTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATES = {
    "templates/docs/Judarn-Document-Template.docx": "scripts/build-document-template.py",
    "templates/slides/Judarn-Presentation-Template.pptx": "scripts/build-slides-template.py",
}
BUILD_TIMES = re.compile(r"<dcterms:(created|modified)\b[^>]*>[^<]*</dcterms:\1>")


def part(name, data):
    """A part in a form that compares equal across builds: canonical XML without the build times."""
    if not name.endswith((".xml", ".rels")):
        return data
    text = data.decode("utf-8-sig")
    if name == "docProps/core.xml":
        text = BUILD_TIMES.sub("", text)
    return ElementTree.canonicalize(text)


def parts(path):
    with zipfile.ZipFile(path) as archive:
        return {name: part(name, archive.read(name)) for name in archive.namelist()}


def differences(committed, built):
    """The names of the parts that are missing, extra or different, one line each."""
    old, new = parts(committed), parts(built)
    return [
        f"{name}: " + ("not in the template" if name not in old else "no longer built" if name not in new else "differs")
        for name in sorted(old.keys() | new.keys())
        if old.get(name) != new.get(name)
    ]


def main():
    failed = False
    with tempfile.TemporaryDirectory() as folder:
        for template, script in TEMPLATES.items():
            built = os.path.join(folder, os.path.basename(template))
            run = subprocess.run(
                [sys.executable, os.path.join(ROOT, script), built], cwd=ROOT, capture_output=True, text=True
            )
            if run.returncode != 0:
                print(run.stderr, file=sys.stderr)
                raise SystemExit(f"✗ {script} failed. Its libraries: pip install -r scripts/requirements.txt")
            found = differences(os.path.join(ROOT, template), built)
            if found:
                failed = True
                print(f"✗ {template} differs from {script} output:", file=sys.stderr)
                for line in found:
                    print(f"    {line}", file=sys.stderr)
                print(f"  Rebuild it: python3 {script}", file=sys.stderr)
            else:
                print(f"✓ {template} matches its build script.")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
