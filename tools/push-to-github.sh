#!/bin/sh
# Push this repository to GitHub once the empty public repository exists.
#
# The Pickle GitHub connection cannot create repositories (createRepository 403), so the
# entrant creates an empty public repo named pantry-pilot first, then runs this script.
#
# Usage: tools/push-to-github.sh [owner/repo]   (default: aoi562227/pantry-pilot)
set -eu
repo="${1:-aoi562227/pantry-pilot}"
cd "$(dirname "$0")/.."
git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/${repo}.git"
if git push -u origin main; then
  echo "Pushed to https://github.com/${repo}"
else
  echo "Push was refused; the remote may have an initial commit. Rebasing and retrying once."
  git pull --rebase origin main
  git push -u origin main
  echo "Pushed to https://github.com/${repo}"
fi
