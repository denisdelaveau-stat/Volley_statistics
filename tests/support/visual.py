"""Visual baselines (SYS-QA-06, SYS-QA-14): screenshots compared with the PNG files of `tests/visual_baselines/`.

The baselines are produced on Linux, the CI reference: another operating system draws the fonts differently (a mean
difference of 7 to 9 against a limit of 3 to 5), which is not a regression. So:

- on Linux (the CI) the screenshots are compared; a failing one is also copied to `tests/_visual_actual/`, which the CI
  publishes as an artifact: those files are what the baseline must become when the change is wanted;
- elsewhere the test is skipped, unless COMPARE_VISUAL_BASELINES=1;
- UPDATE_VISUAL_BASELINES=1 (Linux only) writes the screenshots as the new baselines.
"""
from __future__ import annotations

import os
import shutil
import sys
from pathlib import Path

import pytest
from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[2]
ACTUAL_DIR = ROOT / "tests" / "_visual_actual"
ON_LINUX = sys.platform.startswith("linux")
UPDATING = os.environ.get("UPDATE_VISUAL_BASELINES") == "1"


def visual_baselines_or_skip():
    """First line of a test that compares screenshots."""
    if UPDATING and not ON_LINUX:
        pytest.fail("Visual baselines are produced on Linux only (SYS-QA-06): run UPDATE_VISUAL_BASELINES=1 on the CI image.")
    if not ON_LINUX and os.environ.get("COMPARE_VISUAL_BASELINES") != "1":
        pytest.skip("Visual baselines are compared on Linux, the CI reference (SYS-QA-06); COMPARE_VISUAL_BASELINES=1 compares here anyway.")


FAILURES: list[str] = []  # differences of the running test, reported at its end (tests/conftest.py)


def check_baseline(actual, baseline, limit, label, size=None):
    """Compare a screenshot with its baseline: the largest channel mean of the difference must stay under `limit`.

    A difference does not stop the test: every screenshot of the test is compared and kept for the CI artifact, so one
    CI run gives every baseline to replace; the test fails at its end with the list of the differences."""
    try:
        _compare(actual, baseline, limit, label, size)
    except AssertionError as error:
        FAILURES.append(f"{Path(baseline).name}: {error}")


def take_failures():
    """The differences recorded since the last call, emptied."""
    found = FAILURES[:]
    FAILURES.clear()
    return found


def _compare(actual, baseline, limit, label, size):
    actual, baseline = Path(actual), Path(baseline)
    if UPDATING:
        shutil.copyfile(actual, baseline)
        return
    ACTUAL_DIR.mkdir(exist_ok=True)
    shutil.copyfile(actual, ACTUAL_DIR / baseline.name)  # kept for the CI artifact; removed below when it matches
    assert baseline.exists(), f"Missing visual baseline {baseline.name}"
    observed = Image.open(actual).convert("RGB")
    expected = Image.open(baseline).convert("RGB")
    assert observed.size == expected.size, (label, observed.size, expected.size)
    if size is not None:
        assert observed.size == tuple(size), (label, observed.size, size)
    mean = max(ImageStat.Stat(ImageChops.difference(expected, observed)).mean)
    assert mean < limit, (label, mean, limit)
    (ACTUAL_DIR / baseline.name).unlink(missing_ok=True)
