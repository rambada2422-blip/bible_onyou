"""Prepare and verify the reconstructed handoff on the Windows test machine."""
import hashlib
import json
import shutil
import sys
import zipfile
from pathlib import Path

SOURCE = Path("release-code")
DIST = SOURCE / "dist"
VERSION = "site-7e697d4051e575cf"
MANIFEST = "7e697d4051e575cf81c1eb20c05ea11ba6d2b0e05bbf981336d2da63ccdb931c"
LAUNCHER = "c54e07ef779df6197f095f45f1a9c58ab06116f5cdf18f92317bfa2a58b1b039"
ARCHIVE = "06db75927ff5c7d8c7d538fdd9285bb9b1812f835c490a89ef381ae69c87f35a"
FOLDER = Path("대표 검토") / "바이블 온유 선물판"
EXTRAS = {
    "Onyou.exe": LAUNCHER,
    "game-server.cjs": "306aa8bf6925cca90b87603bf16a95ed3a94ef5464d6c49f93e34938a7d17129",
    "게임여는법.txt": "7ba0bf14c7cf87f1519e0063d3387fa566169a6a06aea88b26c275f23cbf0cd0",
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


if sys.argv[1] == "prepare":
    DIST.mkdir()
    shutil.move("published/candidate", DIST / VERSION)
    (DIST / "site-path.txt").write_text(VERSION + "\n", encoding="ascii")
elif sys.argv[1] == "extract":
    archive, = DIST.glob("*.zip")
    actual_archive = digest(archive.read_bytes())
    print(f"Expected delivery ZIP SHA-256 {ARCHIVE}, reconstructed SHA-256 {actual_archive}")
    expected = dict(EXTRAS)
    manifest = (DIST / VERSION / "manifest.json").read_bytes()
    assert digest(manifest) == MANIFEST
    for entry in json.loads(manifest)["files"]:
        expected["game/" + entry["file"]] = entry["sha256"]
    expected["game/manifest.json"] = MANIFEST
    with zipfile.ZipFile(archive) as bundle:
        assert sorted(bundle.namelist()) == sorted(expected)
        for name, sha in expected.items():
            assert digest(bundle.read(name)) == sha, name
        bundle.extractall(FOLDER)
    print(f"Same {len(expected)} ZIP entries by SHA-256. Windows launcher SHA-256 {LAUNCHER}.")
elif sys.argv[1] == "archive":
    archive, = DIST.glob("*.zip")
    assert digest(archive.read_bytes()) == ARCHIVE, "All file bytes can match across distinct ZIP encodings; report any archive mismatch separately"
