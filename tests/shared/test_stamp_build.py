"""Build number stamped at deployment (docs/specs/SYS-FACTORY.md, SYS-FACTORY-51): the repository keeps the build
« dev » (so branches never conflict on index.html / sw.js), the stamp tool writes the real number in a copy."""
import shutil
import subprocess
import sys

from helpers import ROOT

UI_LANGUAGE = None
TEST_ROLE = None


def stamp(folder, build):
    return subprocess.run([sys.executable, str(ROOT / "tools" / "stamp_build.py"), "--ci", build, "--root", str(folder)],
                          capture_output=True, text=True)


def copy_app(tmp_path):
    for name in ("index.html", "sw.js", "VERSION"):
        shutil.copy(ROOT / name, tmp_path / name)
    return tmp_path


def test_the_files_of_the_repository_keep_the_neutral_build():
    assert "· build dev</div>" in (ROOT / "index.html").read_text(encoding="utf-8")
    assert "-bdev';" in (ROOT / "sw.js").read_text(encoding="utf-8")


def test_the_tool_stamps_the_build_in_a_copy_and_leaves_the_repository_alone(tmp_path):
    before = ((ROOT / "index.html").read_bytes(), (ROOT / "sw.js").read_bytes())
    folder = copy_app(tmp_path)
    done = stamp(folder, "777")
    assert done.returncode == 0, done.stderr
    version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
    assert f"Version {version} · build 777</div>" in (folder / "index.html").read_text(encoding="utf-8")
    assert f"var CACHE = 'volley-horizon-v{version}-b777';" in (folder / "sw.js").read_text(encoding="utf-8")
    assert before == ((ROOT / "index.html").read_bytes(), (ROOT / "sw.js").read_bytes())


def test_the_tool_stamps_twice_and_refuses_a_bad_build(tmp_path):
    folder = copy_app(tmp_path)
    assert stamp(folder, "10").returncode == 0 and stamp(folder, "11").returncode == 0
    assert "build 11</div>" in (folder / "index.html").read_text(encoding="utf-8")
    assert stamp(folder, "abc; rm").returncode != 0


def test_the_deployment_workflow_stamps_the_files_it_publishes():
    # It publishes only the public folders of tools/build_public.py (no docs, tests or tools on the site), then stamps.
    flow = (ROOT / ".github" / "workflows" / "pages.yml").read_text(encoding="utf-8")
    assert "tools/build_public.py --out dist" in flow and "deploy-pages" in flow
    assert flow.index("tools/build_public.py") < flow.index("tools/stamp_build.py --ci")
    assert "test ! -e _site/docs && test ! -e _site/tests" in flow
