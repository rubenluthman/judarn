#!/usr/bin/env python3
"""scripts/check-templates.py: what it counts as a difference. Run: python3 scripts/check-templates.test.py"""
import importlib.util
import os
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location("check", os.path.join(os.path.dirname(__file__), "check-templates.py"))
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)


def core(time):
    return (
        '<cp:coreProperties xmlns:cp="urn:cp" xmlns:dcterms="urn:terms">'
        f"<dcterms:created>{time}</dcterms:created><dcterms:modified>{time}</dcterms:modified></cp:coreProperties>"
    )


class Differences(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)

    def archive(self, name, entries, year=2026):
        path = os.path.join(self.folder.name, name)
        with zipfile.ZipFile(path, "w") as archive:
            for entry, text in entries.items():
                archive.writestr(zipfile.ZipInfo(entry, (year, 1, 1, 0, 0, 0)), text)
        return path

    def test_build_times_are_no_difference(self):
        old = self.archive("a.zip", {"docProps/core.xml": core("2026-01-01T00:00:00Z")}, year=2026)
        new = self.archive("b.zip", {"docProps/core.xml": core("2027-01-01T00:00:00Z")}, year=2027)
        self.assertEqual(check.differences(old, new), [])

    def test_changed_missing_and_extra_parts_are(self):
        old = self.archive("a.zip", {"theme.xml": '<a val="4F81BD"/>', "gone.xml": "<a/>"})
        new = self.archive("b.zip", {"theme.xml": '<a val="020202"/>', "added.xml": "<a/>"})
        self.assertEqual(
            check.differences(old, new),
            ["added.xml: not in the template", "gone.xml: no longer built", "theme.xml: differs"],
        )


if __name__ == "__main__":
    unittest.main()
