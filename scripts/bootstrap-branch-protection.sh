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

  normalize_git_url() {
    local input="$1"
    input="$(printf '%s' "$input" | sed -E 's#^\\[.*\\]\\((.*)\\)$#\\1#')"
    input="${input%/}"
    echo "$input"
  }

  ensure_remote_and_repo() {
    local desired="https://github.com/$OWNER/$REPO.git"
    local has_origin=false
    local current=""
    if git remote | grep -q '^origin$'; then
      has_origin=true
      current="$(normalize_git_url "$(git remote get-url origin)")"
      echo "origin remote exists as: $current"
    fi

    if gh api "repos/$OWNER/$REPO" >/dev/null 2>&1; then
      echo "Repository $OWNER/$REPO exists."
      if [ "$has_origin" = false ] || [ "$current" != "$desired" ]; then
        if [ "$has_origin" = true ]; then
          git remote remove origin
        fi
        git remote add origin "$desired"
        echo "Set origin to $desired"
      fi
      return 0
    fi

    if [ "$has_origin" = true ] && [ "$current" = "$desired" ]; then
      echo "origin exists but repository $OWNER/$REPO does not exist or inaccessible. Removing stale remote."
      git remote remove origin
    fi

    echo "Repository not found. Creating and pushing with gh repo create..."
    gh repo create "$REPO" --public --source . --remote origin --push
    echo "Ensuring origin remote points at $desired"
    if git remote | grep -q '^origin$'; then
      git remote remove origin
    fi
    git remote add origin "$desired"
  }

  ensure_remote_and_repo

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
