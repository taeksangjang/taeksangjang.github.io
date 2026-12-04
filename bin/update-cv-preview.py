#!/usr/bin/env python3
"""Generate local CV page images and text, or verify their freshness in CI."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile


PDF_PATH = Path("assets/pdf/Jang_Taeksang_CV.pdf")
DATA_PATH = Path("_data/cv_preview.json")
IMAGE_DIR = Path("assets/img/cv-preview")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check(root):
    data = json.loads((root / DATA_PATH).read_text())
    if data["pdf_sha256"] != digest(root / PDF_PATH):
        raise ValueError("CV preview is stale; run python3 bin/update-cv-preview.py")
    if not data["pages"]:
        raise ValueError("CV preview has no pages")
    for page in data["pages"]:
        image = root / page["image"].lstrip("/")
        if digest(image) != page["image_sha256"] or not page["text"].strip():
            raise ValueError("CV preview is incomplete; regenerate it")
    print(f"CV preview verified: {len(data['pages'])} pages match the PDF.")


def generate(root):
    for command in ("pdftoppm", "pdftotext"):
        if not shutil.which(command):
            raise RuntimeError(f"{command} is required; install Poppler to regenerate previews")
    pdf = root / PDF_PATH
    source_hash = digest(pdf)
    with tempfile.TemporaryDirectory() as folder:
        temporary = Path(folder)
        subprocess.run(
            ["pdftoppm", "-scale-to", "2200", "-png", str(pdf), str(temporary / "page")],
            check=True,
        )
        text = subprocess.check_output(
            ["pdftotext", "-layout", "-enc", "UTF-8", str(pdf), "-"], text=True
        )
        page_text = text.split("\f")
        if not page_text[-1].strip():
            page_text.pop()
        images = sorted(temporary.glob("page-*.png"), key=lambda path: int(path.stem.split("-")[-1]))
        if len(images) != len(page_text) or not all(part.strip() for part in page_text):
            raise ValueError("Every rendered CV page must have a complete text alternative")
        if digest(pdf) != source_hash:
            raise ValueError("PDF changed during generation; run the command again")
        destination = root / IMAGE_DIR
        destination.mkdir(parents=True, exist_ok=True)
        pages = []
        for index, (image, content) in enumerate(zip(images, page_text), 1):
            width, height = struct.unpack(">II", image.read_bytes()[16:24])
            output = destination / f"page-{index}.png"
            shutil.copyfile(image, output)
            pages.append({
                "image": "/" + str(IMAGE_DIR / output.name),
                "image_sha256": digest(output),
                "width": width,
                "height": height,
                "text": content.strip(),
            })
        for old in destination.glob("page-*.png"):
            if old.name not in {f"page-{index}.png" for index in range(1, len(pages) + 1)}:
                old.unlink()
        data = {"pdf_name": PDF_PATH.name, "pdf_sha256": source_hash, "pages": pages}
        (root / DATA_PATH).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    check(root)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify committed previews without Poppler")
    args = parser.parse_args()
    project = Path(__file__).resolve().parents[1]
    try:
        (check if args.check else generate)(project)
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")
