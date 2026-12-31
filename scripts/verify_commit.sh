#!/usr/bin/env bash
main() {
set -euo pipefail

echo "======================================================="
echo "Judarn Monorepo Pre-Commit Verification Suite"
echo "======================================================="

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# A machine-wide lock for memory-heavy jobs, if `heavy-run` is installed; otherwise run directly (CI, other computers).
heavy() { if command -v heavy-run >/dev/null 2>&1; then heavy-run "$@"; else "$@"; fi; }

# Runs a test step without its output, and prints all of it when the step fails.
quiet() { local out code=0; out=$("$@" 2>&1) || code=$?; [ "$code" = 0 ] || printf '%s\n' "$out" >&2; return "$code"; }

# Steps that need no Swift build or simulator come first, so their failures stop the gate before it queues for the heavy lock.
# Docs-only changes skip the build and test steps (8 to 10 and 14 to 15). The command prints its own reason.
if scripts/commit-checks docs-only; then DOCS_ONLY=1; else DOCS_ONLY=0; fi

echo "1. Design Token Drift & Schema Parity Check..."
node scripts/compile-tokens.ts --check

echo "2. TypeScript Type Check (strict, no emit)..."
node scripts/check-install.ts . || npm ci --no-audit --no-fund
npx tsc --noEmit

echo "3. Token Loader Conformance and Gate Script Tests..."
quiet node --test scripts/lib/design-tokens.test.ts
quiet node --test scripts/check-gate.test.ts

echo "4. Color Dictionary Build Drift Check..."
node scripts/build-color-dictionary.ts --check

echo "5. Color Dictionary MCP Server Stdio Tests..."
quiet node --test tools/color-dictionary/mcp/server.test.ts
quiet node --test tools/color-dictionary/preview-roles.test.ts

echo "6. Consumer Status Tests..."
quiet node --test scripts/consumers.test.ts

echo "7. Cross-Platform Token Version Synchronization Check..."
quiet node --test scripts/bump-version.test.ts
node scripts/sync-version.ts --check

# Runs on docs-only changes too: a DESIGN.md edit is what it watches for.
echo "7b. Claude Artifact Copy Check (docs/claude-artifact/ against docs/DESIGN.md)..."
quiet node --test scripts/artifact-copy.test.ts
node scripts/artifact-copy.ts --check

# Runs on docs-only changes too: a ROADMAP.md edit can reword an item a known failure names.
echo "7c. Known failures' ROADMAP items and stylesheet type rules (components.css)..."
quiet node --test scripts/check-roadmap-items.test.ts scripts/stylelint/stylelint.test.ts
node scripts/check-roadmap-items.ts
node scripts/stylelint/run.ts

echo "7d. Office Template Drift Check (.docx and .pptx against their build scripts)..."
# The first python3 on PATH can lack the template libraries while a later one has them.
PY=""
for candidate in $(which -a python3 2>/dev/null); do
  if "$candidate" -c "import docx, pptx, lxml" 2>/dev/null; then PY="$candidate"; break; fi
done
if [ -z "$PY" ]; then
  echo "✗ No python3 on PATH has the template libraries. Run: pip install -r scripts/requirements.txt" >&2
  exit 1
fi
"$PY" scripts/check-templates.test.py > /dev/null 2>&1
"$PY" scripts/check-templates.py

echo "7e. Apple Drift Check (no control drawn where the host has its own)..."
quiet node --test scripts/check-apple-drift.test.ts
node scripts/check-apple-drift.ts

echo "7f. Public Names Check (every public class, variable and Swift type is in the documents)..."
quiet node --test scripts/check-public-names.test.ts
node scripts/check-public-names.ts

if [ "$DOCS_ONLY" = 1 ]; then
  echo "8 to 10. Skipped (web, render sheet and consumption steps): docs-only change."
else
  echo "8. Web Platform Verification Suite & Packaging Hygiene..."
  node scripts/check-install.ts platforms/web || npm --prefix platforms/web ci --no-audit --no-fund
  npm --prefix platforms/web test
  (cd platforms/web && npm pack --dry-run > /dev/null)
  echo "✓ Web package tests, build and tarball packaging verified."

  echo "9. Render sheet (web components in Chrome, field heights in WebKit too)..."
  quiet node --test scripts/render-sheet/known.test.ts
  quiet node --test scripts/render-sheet/field-height.test.ts scripts/render-sheet/title-room.test.ts
  quiet node --test scripts/render-sheet/units.test.ts
  quiet node --test scripts/render-sheet/shots.test.ts
  quiet node --test scripts/render-sheet/forced-colors.test.ts
  quiet node --test scripts/render-sheet/forms.test.ts scripts/render-sheet/heat-map.test.ts scripts/render-sheet/stepper.test.ts scripts/render-sheet/surfaces.test.ts
  node scripts/render-sheet/run.ts

  echo "10. Cross-Platform External Consumption Contracts..."
  node scripts/verify-consumption.ts
fi

echo "11. Commit Message Hook Verification..."
TMP_MSG_VALID=$(mktemp)
TMP_MSG_INVALID=$(mktemp)
echo "feat(tokens): test valid commit format" > "$TMP_MSG_VALID"
echo "invalid commit message format" > "$TMP_MSG_INVALID"

.githooks/commit-msg "$TMP_MSG_VALID"
if .githooks/commit-msg "$TMP_MSG_INVALID" 2>/dev/null; then
  echo "❌ Hook failed to reject invalid commit message"
  rm -f "$TMP_MSG_VALID" "$TMP_MSG_INVALID"
  exit 1
fi
rm -f "$TMP_MSG_VALID" "$TMP_MSG_INVALID"
echo "✓ Commit-msg hook strictly validated."

echo "12. Machine-specific paths..."
# Home paths are caught by the shared commit checks (13). This covers tool folders and file URLs.
if git grep -nI -e '~/\.gemini' -e '~/\.claude' -e 'file:///' -- . ':!scripts/verify_commit.sh'; then
  echo "❌ tracked files contain private paths" >&2
  exit 1
fi
echo "✓ No private paths in tracked files."

echo "13. Shared commit checks (secrets, paths, emails, links, decision records, version guard, house style, hooks)..."
scripts/commit-checks verify

if [ "$DOCS_ONLY" = 1 ]; then
  echo "14 to 15. Skipped (Swift and iOS steps): docs-only change."
else
  echo "14. Apple Native (Swift) Build & Test Suite..."
  heavy swift build
  echo "   Running swift test (queues behind other heavy jobs if heavy-run is installed)..."
  heavy swift test

  echo "15. Apple iOS Simulator Test Suite (queues behind other heavy jobs if heavy-run is installed)..."
  heavy ./scripts/test-ios.sh
fi

echo "======================================================="
echo "✓ All Monorepo Verification Checks Passed Successfully!"
echo "======================================================="
}
main "$@"; exit
