import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARRIER_ALIASES = {
  INSTABRAIN: ['IB', 'INS', 'INSTA', 'INSTAB'],
  ETHOS: ['ETH', 'E'],
  CHUBB: ['CH', 'CUBB'],
  COREBRIDGE: ['CB', 'CORE'],
  PORTAL_FALLBACK: ['PORTAL', 'P'],
};

const VALID_CARRIERS = Object.keys(CARRIER_ALIASES);

const trackerPathArg = process.argv
  .find((arg) => arg.startsWith('--tracker='))
  ?.split('=')[1]
  ?.trim();

const trackerPath = path.resolve(
  __dirname,
  '..',
  trackerPathArg || process.env.TRACKER_PATH || 'onboarding-tracker-template.md',
);

const scriptPath = path.resolve(__dirname, 'qa-fixtures.js');

function getTrackedCarriers(raw) {
  const lines = raw.split(/\r?\n/);
  const start = lines.findIndex((line) =>
    line.toLowerCase().includes('staged carriers used:')
  );
  if (start < 0) return [];

  const carriers = [];
  const invalid = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim()) break;
    const match = /^\s*-\s*\[[xX]\]\s*([A-Za-z0-9_]+)\s*$/.exec(line);
    if (match) {
      const parsed = normalizeCarrierAlias(match[1]);
      if (parsed) {
        if (!carriers.includes(parsed)) carriers.push(parsed);
      } else {
        invalid.push(match[1].trim());
      }
    }
    const isNextSection = /^\s*-\s*\[\s*[\s]?\]\s*[A-Za-z0-9_]+/.test(line) === false
      && /^\s*\d+\./.test(line.trim());
    if (isNextSection) break;
  }

  if (invalid.length > 0) {
    throw new Error(`Unknown carrier shorthand(s) in staged list: ${invalid.join(', ')}. ` +
      `Allowed: ${VALID_CARRIERS.join(', ')} and aliases [${Object.entries(CARRIER_ALIASES)
        .map(([carrier, aliases]) => `${carrier}=${aliases.join('/')}`).join('; ')}]`);
  }

  return carriers;
}

function normalizeCarrierAlias(value) {
  const normalized = value.trim().toUpperCase();
  for (const [canonical, aliases] of Object.entries(CARRIER_ALIASES)) {
    if (normalized === canonical) return canonical;
    if (aliases.includes(normalized)) return canonical;
  }
  return undefined;
}

function main() {
  if (!fs.existsSync(trackerPath)) {
    console.error(`Tracker file not found: ${trackerPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(trackerPath, 'utf8');
  let carriers = [];
  try {
    carriers = getTrackedCarriers(raw);
  } catch (error) {
    console.error(error?.message ?? 'Failed to parse staged carriers from tracker.');
    process.exit(1);
  }

  if (!carriers.length) {
    console.error('No tracked carriers are currently checked under "Staged carriers used".');
    process.exit(1);
  }

  const result = spawnSync(
    process.execPath,
    [scriptPath, `--carriers=${carriers.join(',')}`],
    { stdio: 'inherit' },
  );

  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }

  process.exit(result.status ?? 0);
}

main();
