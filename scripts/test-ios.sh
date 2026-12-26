#!/usr/bin/env bash
# Runs the Judarn test suite on an iOS simulator so the UIKit branches execute (`swift test` is macOS only).
# With `sim-run` on PATH (the owner's machine) it picks the device, waits for boot, stops a stalled run and shuts
# the simulator down on every exit path. Without it (CI, contributors) it runs plain `xcodebuild` on the iPhone 17
# simulator, with no stall check and no cleanup.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# Prints the lines of a test log that say what failed, each once. The ↳ lines under "recorded an issue" say why a test
# failed, so each stays with its issue, also where two tests fail for the same reason.
summarize() {
  grep -E 'error:|warning:|recorded an issue|↳|Test run with|\*\* TEST|sim-run:' "$1" | awk '/↳/ { if (shown) print; next } { shown = !seen[$0]++ } shown' || true
}
if [ "${1:-}" = --summarize ]; then summarize "$2"; exit; fi

# Seconds without output before sim-run stops the run as hung. xcodebuild prints as it compiles and tests (gaps of 15 s at
# most on a first build at a load average near 90); its long silences are elsewhere, so a build-for-testing step of its own
# would not fill them. Longest measured: 75 s fetching and loading packages in that build, 100 s after the tests end (179 s
# without -collect-test-diagnostics never), 228.7 s in one run and 5 minutes before the first test at a load average near
# 99. The limit is twice the longest.
STALL_SECONDS="${JUDARN_IOS_TEST_STALL:-600}"
XCODEBUILD_FLAGS=(-scheme Judarn -skipPackagePluginValidation -collect-test-diagnostics never)

LOG="$(mktemp)"
set +e
if command -v sim-run >/dev/null 2>&1; then
  sim-run test --stall "$STALL_SECONDS" --max 900 -- xcodebuild test "${XCODEBUILD_FLAGS[@]}" > "$LOG" 2>&1
else
  echo "sim-run not found: running xcodebuild without a stall check or simulator cleanup."
  xcodebuild test "${XCODEBUILD_FLAGS[@]}" -destination 'platform=iOS Simulator,name=iPhone 17' \
    -parallel-testing-enabled NO > "$LOG" 2>&1
fi
STATUS=$?
set -e

summarize "$LOG"
# sim-run exits 75 when the simulator itself is broken; its own `sim-run:` line, printed above, says why.
if [ "$STATUS" -eq 75 ]; then
  echo "❌ the simulator failed (not a test failure). Log: $LOG" >&2
  exit 1
elif [ "$STATUS" -ne 0 ]; then
  echo "❌ iOS simulator tests failed or timed out (status $STATUS). Log: $LOG" >&2
  exit 1
fi
rm -f "$LOG"
echo "✓ iOS simulator tests passed."
