"""Downloads the French voice model of the SPEECH capture (UI-CAPTURE-VOICE) into models/.

The model (Vosk small FR 0.22, 40 MB) is not kept in the repository: it is an asset of the GitHub release
« voice-model-fr-0.22 ». The Pages deployment (.github/workflows/pages.yml) runs this tool so that the site serves it
from its own origin, as js/voice-engine.js expects (modelUrl, SYS-ARCH-01). Run it once locally to try the voice
capture from a web server. The file is checked against its SHA-256; a file already there and correct is kept.

    python tools/fetch_voice_model.py                 # into models/
    python tools/fetch_voice_model.py --dest _site/models
"""
import argparse
import hashlib
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NAME = "vosk-model-small-fr-0.22.tar.gz"
URL = "https://github.com/denisdelaveau-stat/Volley_statistics/releases/download/voice-model-fr-0.22/" + NAME
SHA256 = "928fdb023311317233734b48d1f8a5fdae22c79d0f24631779b0520307f6ff25"


def digest(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def fetch(dest, url=URL, expected=SHA256):
    dest = Path(dest)
    dest.mkdir(parents=True, exist_ok=True)
    target = dest / NAME
    if target.is_file() and digest(target) == expected:
        print(f"{target} : déjà présent et vérifié.")
        return target
    part = target.with_suffix(target.suffix + ".part")
    with urllib.request.urlopen(url, timeout=120) as answer, open(part, "wb") as out:
        while chunk := answer.read(1 << 20):
            out.write(chunk)
    found = digest(part)
    if found != expected:
        part.unlink()
        raise SystemExit(f"Empreinte inattendue pour {NAME} : {found} (attendu {expected}).")
    part.replace(target)
    print(f"{target} : téléchargé et vérifié ({target.stat().st_size // (1024 * 1024)} Mo).")
    return target


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--dest", default=str(ROOT / "models"))
    args = ap.parse_args(argv)
    fetch(args.dest)
    return 0


if __name__ == "__main__":
    sys.exit(main())
