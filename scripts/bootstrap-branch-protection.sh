#!/usr/bin/env bash
set -euo pipefail

OWNER="jayhilt-ai"
REPO="underwriting-engine"
BRANCH="main"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

printf "\nStarting bootstrap for %s/%s from %s\n" "$OWNER" "$REPO" "$ROOT_DIR"

if ! command -v gh >/dev/null 2>&1; then
  echo "GitHub CLI (gh) is required for this workflow. Install and run gh auth login." >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "npm is required to run branch:protection:apply." >&2
  exit 1
fi

(cd "$ROOT_DIR" && {
  if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    echo "Initializing git repository..."
    git init
  fi

  echo "Checking git status..."
  git status --short

  if ! gh auth status >/dev/null 2>&1; then
    echo "Please run: gh auth login" >&2
    exit 1
  fi

  CURRENT_USER=$(gh api user -q .login)
  echo "Authenticated as: $CURRENT_USER"

  if [[ "$CURRENT_USER" != "$OWNER" ]]; then
    echo "Warning: authenticated user '$CURRENT_USER' != target owner '$OWNER'." >&2
    echo "The commands below still run, but branch protection will target $OWNER/$REPO." >&2
  fi

  if ! git remote | grep -q '^origin$'; then
    echo "No origin remote found. Checking if repository exists..."
    if gh api "repos/$OWNER/$REPO" >/dev/null 2>&1; then
      echo "Repository exists. Adding remote."
      git remote add origin "https://github.com/$OWNER/$REPO.git"
    else
      echo "Repository not found. Creating and pushing with gh repo create..."
      gh repo create "$REPO" --public --source . --remote origin --push
    fi
  else
    echo "origin remote exists."
  fi

  echo "Pushing to origin/$BRANCH..."
  git add .
  git commit -m "chore: bootstrap underwriting-engine" >/dev/null 2>&1 || true
  git push -u origin "$BRANCH"

  echo "Running dry-run check for branch protection payload..."
  npm run branch:protection:apply -- --dry-run --owner "$OWNER" --repo "$REPO" --branch "$BRANCH"

  echo "Applying branch protection."
  npm run branch:protection:apply -- --apply --owner "$OWNER" --repo "$REPO" --branch "$BRANCH"
})

echo "Done."
