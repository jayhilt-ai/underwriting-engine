# Branch Protection Setup (main)

Use this to enforce the underwriting preflight as a required gate before merge.

## Prerequisites
- You are a repo admin (or have permission to edit branch protection rules).
- GitHub CLI installed: `gh`, or a GitHub token (`GITHUB_TOKEN` / `GH_TOKEN`) for API apply.
- Authenticated session: `gh auth login`.

## Option A: GitHub UI (recommended first time)
1. Open repository **Settings → Branches → Branch protection rules → Add rule**.
2. Set **Branch name pattern**: `main`.
3. Enable:
   - Require a pull request before merging.
   - Require approvals (at least 1; set your preferred minimum).
   - Dismiss stale PR approvals when new commits are pushed.
   - Require status checks to pass before merging.
     - Select `underwriting-preflight` and `release-gate` (workflow names/check contexts shown in GitHub).
   - Require branches to be up to date before merging (recommended).
4. Optionally enable:
   - Restrict who can push to matching branches.
   - Require signed commits (if your org policy requires it).
5. Save.

## Option B: GitHub CLI (automated script)

If you want this fully reproducible from CI/terminal, use the script:

```bash
cd /Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine

# one-click bootstrap for jayhilt-ai/underwriting-engine
./scripts/bootstrap-branch-protection.sh
```

```bash
gh repo view --json nameWithOwner,defaultBranchRef

# preview what will be sent (safe)
npm run branch:protection:apply -- --dry-run

# if you run outside a git repo, add owner/repo for clearer target:
npm run branch:protection:apply -- --dry-run --owner your-org --repo underwriting-engine

# once confirmed, apply to main with gh
npm run branch:protection:apply -- --apply --owner your-org --repo underwriting-engine

# once confirmed, apply with token from env (no gh required)
GITHUB_TOKEN=ghp_xxx npm run branch:protection:apply -- --apply --owner your-org --repo underwriting-engine

# optionally target another owner/repo
npm run branch:protection:apply -- --owner your-org --repo underwriting-engine --branch main --apply
```
In this environment, `--dry-run` is safe and will work without `gh`. For `--apply`, `gh` is required; if --owner/--repo are omitted, it uses the current `gh` authenticated repository context.

## Verification
- Open a PR to `main` with a known failing fixture by temporarily breaking `scripts/preflight.js`.
- Confirm merge is blocked until both checks pass:
  - `underwriting-preflight`
  - `release-gate`
- In a healthy state, require mergeers to see both checks green before merge.

## Fast rollback (if needed)
- Disable status checks briefly from the same Branch protection rule page while investigating.
- Run `git push --force-with-lease` only if absolutely necessary after temporary bypass and document reason.
