#!/usr/bin/env bash
# Approved test gate: the whole pytest + Playwright suite, organised by screen under tests/.
# Extra arguments are passed to pytest (the CI passes -rfE).
# The tests run in parallel on every core when pytest-xdist is installed (the CI installs it): each worker has its own
# Chromium and every test its own browser context, so the tests share nothing.
set -euo pipefail
cd "$(dirname "$0")/.."
parallel=()
if python -c "import xdist" 2>/dev/null; then parallel=(-n logical); fi
python -m pytest -q tests "${parallel[@]}" "$@"
