#!/bin/bash
# ============================================================
# Reusable push helper for future updates. The token is read
# from an environment variable each time you run this — it is
# never written to a file or saved into .git/config.
#
# Usage:
#   export GITHUB_TOKEN=ghp_xxxxxxxxxxxx
#   bash push.sh "describe what changed"
#
# Get a token: https://github.com/settings/tokens/new (scope: repo)
# ============================================================
set -e

if [ -z "$GITHUB_TOKEN" ]; then
  echo "Set GITHUB_TOKEN first: export GITHUB_TOKEN=ghp_..."
  echo "Generate one at: https://github.com/settings/tokens/new  (scope: repo)"
  exit 1
fi

MSG="${1:-Update}"

git add -A
git commit -m "$MSG" || echo "(nothing new to commit)"

git -c http.extraHeader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GITHUB_TOKEN" | base64)" push origin main
echo "Pushed."
