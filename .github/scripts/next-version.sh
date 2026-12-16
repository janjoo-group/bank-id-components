#!/usr/bin/env bash
#
# Prints the next version (v1.2.3) from the commits since the latest release, or nothing when
# none of them changes the package for its users:
#
#   feat!: ... or a "BREAKING CHANGE: ..." footer  -> major
#   feat: ...                                      -> minor
#   fix: ..., perf: ..., build: ...                -> patch
#   docs:, test:, ci:, chore:, refactor: ...       -> no release
#
# Usage: next-version.sh

set -euo pipefail

latest=$(git describe --tags --abbrev=0 --match 'v[0-9]*.[0-9]*.[0-9]*' --exclude '*-*')
subjects=$(git log --format=%s "$latest..HEAD")
messages=$(git log --format=%B "$latest..HEAD")
IFS=. read -r major minor patch <<< "${latest#v}"

if grep -qE '^[a-z]+(\([^)]+\))?!: ' <<< "$subjects" || grep -qE '^BREAKING[ -]CHANGE: ' <<< "$messages"; then
    next="$((major + 1)).0.0"
elif grep -qE '^feat(\([^)]+\))?: ' <<< "$subjects"; then
    next="$major.$((minor + 1)).0"
elif grep -qE '^(fix|perf|build)(\([^)]+\))?: ' <<< "$subjects"; then
    next="$major.$minor.$((patch + 1))"
else
    exit 0
fi

echo "v$next"
