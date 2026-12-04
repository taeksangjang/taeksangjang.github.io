#!/usr/bin/env python3
"""Preserve and verify the PDF.js bundle after the site's asset processors."""

import argparse
from pathlib import Path
import shutil
import sys

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--restore", action="store_true", help="Copy the verified bundle after site processing")
args = parser.parse_args()
if args.restore:
    shutil.copytree(root / "assets/lib/pdfjs", root / "_site/assets/lib/pdfjs", dirs_exist_ok=True)
extensions = {".html", ".css", ".js", ".mjs", ".json", ".ftl", ".wasm"}
count = 0
for source in (root / "assets/lib/pdfjs").rglob("*"):
    if not source.is_file() or source.suffix not in extensions:
        continue
    relative = source.relative_to(root)
    output = root / "_site" / relative
    if not output.is_file() or output.read_bytes() != source.read_bytes():
        sys.exit(f"PDF.js asset missing or rewritten during build: {relative}")
    count += 1
if not count:
    sys.exit("No PDF.js runtime assets found")
print(f"PDF.js build integrity verified: {count} runtime assets preserved.")
