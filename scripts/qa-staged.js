import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const scriptPath = path.resolve(__dirname, 'qa-fixtures.js');

const stagedArg = process.env.STAGED_CARRIERS?.trim() || process.env.npm_config_carriers?.trim();

if (!stagedArg) {
  console.error('STAGED_CARRIERS is required. Example: STAGED_CARRIERS=CHUBB,ETHOS npm run qa:staged');
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  [scriptPath, `--carriers=${stagedArg}`],
  { stdio: 'inherit' },
);

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 0);

