#!/bin/bash
# ============================================================
# One-time: create a brand-new GitHub repo and push this project
# into it with clean history.
#
# Usage (run from inside the autographverse/ folder):
#   export GITHUB_TOKEN=ghp_xxxxxxxxxxxx
#   bash create-new-repo.sh
#
# Get a token: https://github.com/settings/tokens/new
#   - Note: "autographverse repo setup"
#   - Expiration: 7 days is plenty — you can delete it after this runs
#   - Scopes: check "repo" (classic token), that's all that's needed
#
# The token is only read from the environment for this one run —
# it is never written to disk or saved into .git/config.
#
# Want a different repo name? Edit REPO_NAME below first.
# ============================================================
set -e

REPO_NAME="autographverse-app"
USERNAME="thehabes32"

if [ -z "$GITHUB_TOKEN" ]; then
  echo "Set GITHUB_TOKEN first: export GITHUB_TOKEN=ghp_..."
  echo "Generate one at: https://github.com/settings/tokens/new  (scope: repo)"
  exit 1
fi

echo "Creating $USERNAME/$REPO_NAME on GitHub..."
RESPONSE=$(curl -s -X POST \
  -H "Authorization: token $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github.v3+json" \
  https://api.github.com/user/repos \
  -d "{\"name\":\"$REPO_NAME\",\"description\":\"Daily autograph guessing game for sports card collectors\",\"private\":false,\"auto_init\":false}")

REPO_URL=$(echo "$RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('html_url',''))" 2>/dev/null || true)
if [ -z "$REPO_URL" ]; then
  echo "Repo may already exist or creation failed — response was:"
  echo "$RESPONSE"
  REPO_URL="https://github.com/$USERNAME/$REPO_NAME"
fi

git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/$USERNAME/$REPO_NAME.git"

git -c http.extraHeader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GITHUB_TOKEN" | base64)" push -u origin main

echo ""
echo "Done. Repo is live at: $REPO_URL"
echo "Your token was only used in memory for this push — nothing was saved to disk."
echo ""
echo "From now on, use push.sh for future updates (same project folder):"
echo "  export GITHUB_TOKEN=ghp_..."
echo "  bash push.sh \"commit message\""
