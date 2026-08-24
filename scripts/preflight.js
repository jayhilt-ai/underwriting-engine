import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const qaFixturesPath = path.resolve(__dirname, 'qa-fixtures.js');
const qaStagedPath = path.resolve(__dirname, 'qa-staged.js');
const qaTrackerPath = path.resolve(__dirname, 'qa-staged-from-tracker.js');
const summaryPath = path.resolve(process.cwd(), 'preflight-result.json');

const argv = process.argv.slice(2);
const requireStaged = argv.includes('--require-staged');
const outputJson = argv.includes('--json');
const trackerArg = argv.find((arg) => arg.startsWith('--tracker='))?.split('=')[1]?.trim();

const trackerPath = path.resolve(
  __dirname,
  '..',
  trackerArg || process.env.TRACKER_PATH || 'onboarding-tracker-template.md',
);

function runNodeScript(scriptPath, scriptArgs = [], env = process.env) {
  const result = spawnSync(process.execPath, [scriptPath, ...scriptArgs], {
    stdio: 'inherit',
    env,
  });

  if (result.error) {
    console.error(`Failed to run ${path.basename(scriptPath)}: ${result.error.message}`);
    return 1;
  }

  return result.status ?? 0;
}

function hasValue(value) {
  return !!value && String(value).trim().length > 0;
}

let exitCode = 0;
const steps = [];
const addStep = (name, status, details = {}) => {
  steps.push({ name, status, ...details });
};

console.log('🚀 Starting underwriting preflight checks');
addStep('preflight.start', 'running');

exitCode = runNodeScript(qaFixturesPath);
if (exitCode !== 0) {
  addStep('qa:fixtures', 'failed');
  steps[0].status = 'failed';
  if (outputJson) {
    writeSummary({ status: 'failed', reason: 'qa:fixtures failed' });
  }
  process.exit(exitCode);
}
addStep('qa:fixtures', 'passed');

const stagedFromEnv = process.env.STAGED_CARRIERS?.trim() || process.env.npm_config_carriers?.trim();
if (hasValue(stagedFromEnv)) {
  console.log('🎯 Running staged carrier subset from env');
    exitCode = runNodeScript(qaStagedPath, [], process.env);
    if (exitCode !== 0) {
      addStep('qa:staged', 'failed', { carriers: stagedFromEnv });
      steps[0].status = 'failed';
      if (outputJson) {
        writeSummary({ status: 'failed', reason: 'qa:staged failed' });
      }
      process.exit(exitCode);
    }
  addStep('qa:staged', 'passed', { carriers: stagedFromEnv });
}

if (fs.existsSync(trackerPath)) {
  if (hasValue(process.env.TRACKER_PATH) || hasValue(trackerArg) || (requireStaged || stagedFromEnv)) {
    console.log(`📄 Running tracker-driven staged QA from ${trackerPath}`);
    exitCode = runNodeScript(qaTrackerPath, trackerArg ? [`--tracker=${trackerArg}`] : [], {
      ...process.env,
      TRACKER_PATH: trackerArg ? trackerArg : process.env.TRACKER_PATH,
    });
    if (exitCode !== 0) {
      addStep('qa:staged:tracker', 'failed', { trackerPath });
      steps[0].status = 'failed';
      if (outputJson) {
        writeSummary({ status: 'failed', reason: 'qa:staged:tracker failed' });
      }
      process.exit(exitCode);
    }
    addStep('qa:staged:tracker', 'passed', { trackerPath });
  }
} else if (requireStaged) {
  steps.push({ name: 'qa:staged:tracker', status: 'failed', reason: `TRACKER_PATH does not exist: ${trackerPath}` });
  steps[0].status = 'failed';
  console.error(`TRACKER_PATH does not exist: ${trackerPath}`);
  if (outputJson) {
    writeSummary({ status: 'failed', reason: 'tracker path missing' });
  }
  process.exit(1);
}

if (!hasValue(stagedFromEnv) && !hasValue(process.env.TRACKER_PATH) && !hasValue(trackerArg) && !requireStaged) {
  console.log('ℹ️  No staged carrier set provided and no tracker override; preflight completed with baseline fixtures only.');
  addStep('qa:staged', 'skipped', { reason: 'No staged carriers provided.' });
  addStep('qa:staged:tracker', 'skipped', { reason: 'No tracker override provided.' });
}

steps[0].status = 'passed';
console.log('✅ Preflight checks passed');
if (outputJson) {
  const summary = {
    status: 'passed',
    timestamp: new Date().toISOString(),
    steps,
  };
  console.log(JSON.stringify(summary, null, 2));
  writeSummary(summary);
}
process.exit(0);

function writeSummary(summary) {
  const payload = {
    status: summary.status === 'failed' ? 'failed' : 'passed',
    timestamp: summary.timestamp || new Date().toISOString(),
    steps,
    ...(summary.status === 'failed' && summary.reason ? { reason: summary.reason } : {}),
  };
  fs.writeFileSync(summaryPath, JSON.stringify(payload, null, 2));
}
        status: 'passed',
        timestamp: new Date().toISOString(),
        steps,
      };
  fs.writeFileSync(summaryPath, JSON.stringify(payload, null, 2));
}
