#!/usr/bin/env bash
# Installs the Playwright browsers (chromium, webkit) and their system libraries on a CI runner (SYS-FACTORY-58).
#   tools/ci_install_browsers.sh deps   the browsers come from the cache: only the system libraries
#   tools/ci_install_browsers.sh full   browsers and system libraries
# It usually takes 20 to 40 s, but apt sometimes hangs on a slow mirror (7, 12 and more than 15 min seen on
# 2026-12-31 and 2027-01-01). Each try is cut after a time limit and started again, up to 3 times, instead of
# waiting for the job timeout.
set -u
mode="${1:-full}"
if [ "$mode" = "deps" ]; then
  cmd=(python -m playwright install-deps chromium webkit)
  limit=120
else
  cmd=(python -m playwright install --with-deps chromium webkit)
  limit=300
fi

# The man pages are never read on a runner; rebuilding their index after each apt install costs time.
sudo rm -f /var/lib/man-db/auto-update

for try in 1 2 3; do
  if timeout -k 10 "$limit" "${cmd[@]}"; then
    exit 0
  fi
  echo "::warning::Browser install, try $try stopped or failed after at most $limit s; trying again."
  # A try cut in the middle of apt can leave its lock and half-configured packages behind.
  sudo pkill -x apt-get 2>/dev/null || true
  sudo pkill -x dpkg 2>/dev/null || true
  sudo rm -f /var/lib/dpkg/lock-frontend /var/lib/dpkg/lock /var/lib/apt/lists/lock /var/cache/apt/archives/lock
  sudo dpkg --configure -a || true
done
echo "::error::Browser install failed 3 times."
exit 1
