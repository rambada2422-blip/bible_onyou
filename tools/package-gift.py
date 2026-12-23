"""Package the site built by build-site.js and verify the bytes in the gift ZIP."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
from tempfile import NamedTemporaryFile, TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo


def desktop_files(root, manifest_hash):
    desktop = root / "tools/desktop"
    with TemporaryDirectory() as temp:
        executable = Path(temp) / "Onyou.exe"
        subprocess.run([
            "go", "build", "-trimpath", "-buildvcs=false",
            "-ldflags", f"-s -w -X main.manifestSHA={manifest_hash}",
            "-o", str(executable), ".",
        ], check=True, cwd=desktop, env={**os.environ, "GOOS": "windows", "GOARCH": "amd64", "CGO_ENABLED": "0"})
        return {
            "Onyou.exe": executable.read_bytes(),
            "게임여는법.txt": (desktop / "게임여는법.txt").read_bytes(),
            "game-server.cjs": (root / "tools/test/third/site-server.js").read_bytes(),
        }


def write_entry(bundle, name, data):
    entry = ZipInfo(name, (2026, 12, 18, 0, 0, 0))
    entry.create_system = 3
    entry.external_attr = 0o100644 << 16
    compressed = Path(name).suffix.lower() in {".js", ".cjs", ".exe", ".css", ".html", ".json", ".svg", ".txt"}
    bundle.writestr(entry, data, compress_type=ZIP_DEFLATED if compressed else ZIP_STORED, compresslevel=6)


def package(dist, desktop=False):
    version = (dist / "site-path.txt").read_text().strip()
    if not re.fullmatch(r"site-[0-9a-f]{16}", version):
        raise ValueError("빌드 폴더 이름을 확인하세요")
    site = dist / version
    manifest = (site / "manifest.json").read_bytes()
    files = {row["file"]: row["sha256"] for row in json.loads(manifest)["files"]}
    files["manifest.json"] = hashlib.sha256(manifest).hexdigest()
    prefix = "game/" if desktop else ""
    extras = desktop_files(dist.parent, files["manifest.json"]) if desktop else {}
    kind = "선물판" if desktop else "사이트"
    archive = dist / f"바이블온유_크리스마스_{kind}_{version[5:13]}.zip"

    with NamedTemporaryFile(dir=dist, delete=False) as temp:
        pending = Path(temp.name)
    try:
        with ZipFile(pending, "w") as bundle:
            for name in sorted(files):
                source = site / name
                source.resolve().relative_to(site.resolve())
                write_entry(bundle, prefix + name, source.read_bytes())
            for name, data in extras.items():
                write_entry(bundle, name, data)
        with ZipFile(pending) as bundle:
            for name, expected in files.items():
                if hashlib.sha256(bundle.read(prefix + name)).hexdigest() != expected:
                    raise ValueError(f"압축본이 빌드 목록과 다릅니다: {name}")
            for name, data in extras.items():
                if bundle.read(name) != data:
                    raise ValueError(f"실행 파일이 원본과 다릅니다: {name}")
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--desktop", action="store_true", help="Include the Windows launcher and local server")
    package(Path(__file__).resolve().parent.parent / "dist", parser.parse_args().desktop)
