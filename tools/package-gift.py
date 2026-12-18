"""Package the site built by build-site.js and verify the bytes in the gift ZIP."""
import hashlib
import json
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo


def package(dist):
    version = (dist / "site-path.txt").read_text().strip()
    if not re.fullmatch(r"site-[0-9a-f]{16}", version):
        raise ValueError("빌드 폴더 이름을 확인하세요")
    site = dist / version
    manifest = (site / "manifest.json").read_bytes()
    files = {row["file"]: row["sha256"] for row in json.loads(manifest)["files"]}
    files["manifest.json"] = hashlib.sha256(manifest).hexdigest()
    archive = dist / f"바이블온유_크리스마스_사이트_{version[5:13]}.zip"

    with NamedTemporaryFile(dir=dist, delete=False) as temp:
        pending = Path(temp.name)
    try:
        with ZipFile(pending, "w") as bundle:
            for name in sorted(files):
                source = site / name
                source.resolve().relative_to(site.resolve())
                # The gift archives use one timestamp and Unix mode on every platform.
                entry = ZipInfo(name, (2026, 12, 18, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                text_file = source.suffix.lower() in {".js", ".css", ".html", ".json", ".svg", ".txt"}
                bundle.writestr(entry, source.read_bytes(),
                                compress_type=ZIP_DEFLATED if text_file else ZIP_STORED,
                                compresslevel=6)
        with ZipFile(pending) as bundle:
            for name, expected in files.items():
                if hashlib.sha256(bundle.read(name)).hexdigest() != expected:
                    raise ValueError(f"압축본이 빌드 목록과 다릅니다: {name}")
        os.replace(pending, archive)
    finally:
        pending.unlink(missing_ok=True)
    print(archive)
    with archive.open("rb") as stream:
        digest = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    print(f"{archive.stat().st_size} bytes · SHA-256 {digest.hexdigest()}")


if __name__ == "__main__":
    package(Path(__file__).resolve().parent.parent / "dist")
