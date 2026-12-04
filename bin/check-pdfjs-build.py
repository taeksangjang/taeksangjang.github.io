#!/usr/bin/env python3
"""Reject PDF.js runtime assets modified by the site's build/minifiers."""

from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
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
