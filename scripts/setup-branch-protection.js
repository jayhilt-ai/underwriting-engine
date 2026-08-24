import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workflowsDir = path.resolve(__dirname, '../.github/workflows');

const HELP_TEXT = `Usage:
  node scripts/setup-branch-protection.js [--options]

Options:
  --dry-run             Preview payload and target repo/branch only (no API call).
  --apply               Apply branch protection changes.
  --owner <owner>       GitHub org/user owner for the target repository.
  --repo <repo>         Repository name for the target repository.
  --branch <branch>     Branch to protect (default: main).
  --approvals <n>       Required approvals count (default: 1, min: 1).
  --linearHistory false  Disable linear-history requirement (default: true).
  --token <token>       Optional token (GITHUB_TOKEN/GH_TOKEN) to apply without gh.

Examples:
  npm run branch:protection:apply -- --dry-run
  npm run branch:protection:apply -- --apply
  npm run branch:protection:apply -- --owner your-org --repo underwriting-engine --branch main --apply
`;

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const eq = token.indexOf('=');
    if (eq > -1) {
      args[token.slice(2, eq)] = token.slice(eq + 1);
    } else {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i++;
      } else {
        args[key] = true;
      }
    }
  }
  return args;
}

function collectContexts() {
  if (!fs.existsSync(workflowsDir)) {
    throw new Error(`No workflows directory found: ${workflowsDir}`);
  }
  const files = fs
    .readdirSync(workflowsDir)
    .filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'))
    .sort();
  if (files.length === 0) {
    throw new Error(`No workflow files found in ${workflowsDir}`);
  }
  return [...new Set(files.map((file) => {
    const content = fs.readFileSync(path.resolve(workflowsDir, file), 'utf8');
    const nameMatch = /^name:\s*(.+?)\s*$/m.exec(content);
    return nameMatch ? nameMatch[1].trim().replace(/^['"]|['"]$/g, '') : path.basename(file, path.extname(file));
  }))];
}

function runGhVersion() {
  const version = execSync('gh --version', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  console.log(`GitHub CLI: ${version.split('\n')[0]}`);
}

function hasGh() {
  try {
    execSync('gh --version', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return true;
  } catch {
    return false;
  }
}

function getRemoteOwnerRepoFromGit() {
  const remote = execSync('git remote get-url origin', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

  if (remote.startsWith('git@github.com:')) {
    const pathPart = remote.replace(/^git@github.com:/, '').replace(/\.git$/, '');
    const [owner, repo] = pathPart.split('/');
    if (!owner || !repo) throw new Error('Could not parse SSH remote');
    return { owner, repo };
  }

  const url = new URL(remote);
  if (url.hostname !== 'github.com') throw new Error('Remote is not github.com');
  const parts = url.pathname.replace(/^\//, '').replace(/\.git$/, '').split('/');
  if (parts.length < 2) throw new Error('Could not parse HTTPS remote');
  return { owner: parts[0], repo: parts[1] };
}

function resolveDefaultBranch(owner, repo) {
  try {
    const result = execSync(`gh api repos/${owner}/${repo} --jq .default_branch`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    return result || 'main';
  } catch {
    return 'main';
  }
}

function parseRepoFromArgsOrEnv(args, requireInference) {
  if (args.owner || process.env.GITHUB_OWNER) {
    const owner = args.owner || process.env.GITHUB_OWNER;
    const repo = args.repo || args.repository || process.env.GITHUB_REPO;
    if (!repo) {
      throw new Error('Set --repo (or GITHUB_REPO) when you also set --owner (or GITHUB_OWNER).');
    }
    return { owner, repo };
  }

  if (process.env.GITHUB_REPOSITORY) {
    const [owner, repo] = process.env.GITHUB_REPOSITORY.split('/');
    if (owner && repo) return { owner, repo };
  }

  if (!requireInference) {
    return { owner: '(not-detected)', repo: '(set --owner --repo)' };
  }

  try {
    if (hasGh()) {
      const remote = execSync('gh repo view --json owner,name --jq ".owner.login + \"/\" + .name"', {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim();
      if (!remote.includes('/')) throw new Error('Could not parse owner/repo from gh context');
      const [owner, repo] = remote.split('/');
      return { owner, repo, inferred: true };
    }

    const inferred = getRemoteOwnerRepoFromGit();
    return { ...inferred, inferred: true };
  } catch {
    throw new Error('Could not infer owner/repo. Provide --owner and --repo or set GITHUB_OWNER/GITHUB_REPO, and run in repo with a GitHub remote configured.');
  }
}

function buildPayload(contexts, branch, approvals, enableLinearHistory) {
  return {
    enforce_admins: false,
    required_pull_request_reviews: {
      required_approving_review_count: approvals,
      dismiss_stale_reviews: true,
      require_code_owner_reviews: false,
      require_last_push_approval: false,
    },
    required_status_checks: {
      strict: true,
      contexts,
    },
    restrictions: null,
    required_linear_history: enableLinearHistory,
    allow_force_pushes: false,
    allow_deletions: false,
    required_conversation_resolution: true,
    lock_branch: false,
    allow_fork_syncing: false,
    required_signatures: false,
  };
}

function printHelp() {
  console.log(HELP_TEXT);
}

function runWithGh(endpoint, payload) {
  const command = [
    'gh api --method PUT',
    endpoint,
    `--field enforce_admins=${payload.enforce_admins}`,
    `--field required_pull_request_reviews='${JSON.stringify(payload.required_pull_request_reviews)}'`,
    `--field required_status_checks='${JSON.stringify(payload.required_status_checks)}'`,
    `--field restrictions='${payload.restrictions === null ? 'null' : JSON.stringify(payload.restrictions)}'`,
    `--field required_linear_history=${payload.required_linear_history}`,
    `--field allow_force_pushes=${payload.allow_force_pushes}`,
    `--field allow_deletions=${payload.allow_deletions}`,
    `--field required_conversation_resolution=${payload.required_conversation_resolution}`,
    `--field lock_branch=${payload.lock_branch}`,
    `--field allow_fork_syncing=${payload.allow_fork_syncing}`,
    `--field required_signatures=${payload.required_signatures}`,
  ].join(' ');

  console.log(`\nRunning:\n${command}`);
  execSync(command, { stdio: 'inherit' });
}

async function runWithToken(endpoint, payload, token) {
  const url = `https://api.github.com/${endpoint}`;
  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'underwriting-branch-protection-script',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub API error ${response.status} ${response.statusText}: ${body}`);
  }
}

function preflightWithGh(owner, repo, branch) {
  const repoEndpoint = `repos/${owner}/${repo}`;
  const branchEndpoint = `${repoEndpoint}/branches/${branch}`;

  try {
    execSync(`gh api ${repoEndpoint}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    throw new Error(`Cannot access repository ${owner}/${repo}. Confirm it exists and your token has access.`);
  }

  try {
    execSync(`gh api ${branchEndpoint}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    throw new Error(`Branch '${branch}' was not found in ${owner}/${repo}. Set --branch to the actual default branch.`);
  }
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.help || args.h) {
    printHelp();
    return;
  }

  const contexts = collectContexts();
  const dryRun = !!args['dry-run'];
  const initialBranch = args.branch || 'main';
  const approvals = Number.parseInt(args.approvals || args.requiredApprovals || '1', 10);
  const enableLinearHistory = String(args.linearHistory || 'true').toLowerCase() !== 'false';
  const apply = !!args.apply;

  if (Number.isNaN(approvals) || approvals < 1) {
    throw new Error('--approvals must be a number >= 1');
  }

  const { owner, repo } = parseRepoFromArgsOrEnv(args, apply || false);
  const branch = initialBranch === 'main' && hasGh() && !args.branch
    ? resolveDefaultBranch(owner, repo)
    : initialBranch;

  const payload = buildPayload(contexts, branch, approvals, enableLinearHistory);
  const endpoint = `repos/${owner}/${repo}/branches/${branch}/protection`;

  console.log(`Branch protection target: ${owner}/${repo} -> ${branch}`);
  console.log(`Contexts (${contexts.length}):`);
  for (const c of contexts) console.log(`- ${c}`);
  console.log(`Payload: ${JSON.stringify(payload, null, 2)}`);

  if (dryRun && !apply) {
    if (owner.startsWith('(')) {
      console.log('Target repository not detected for dry-run. Add --owner and --repo to validate API payload against your repo.');
    }
    console.log('\nDry-run complete. No API call made.');
    return;
  }

  if (!apply) {
    console.log('\nRefusing to run apply without --apply');
    console.log('Re-run with --apply for an actual API call.');
    return;
  }

  const token = args.token || process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (hasGh()) {
    runGhVersion();
    preflightWithGh(owner, repo, branch);
    runWithGh(endpoint, payload);
  } else if (token) {
    await runWithToken(endpoint, payload, token);
    console.log('\nBranch protection applied via token auth.');
  } else {
    throw new Error('GitHub CLI is not installed and no token was provided. Install gh, or pass --token/GITHUB_TOKEN/GH_TOKEN, then run with --apply.');
  }

  console.log(`\nBranch protection applied for ${owner}/${repo} ${branch}`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
