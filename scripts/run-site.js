import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const rootDir = path.resolve(process.cwd());
const siteEnvPath = path.join(rootDir, 'examples', 'env.template');
const dotEnvPath = path.join(rootDir, '.env');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const contents = fs.readFileSync(filePath, 'utf8');
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const delimiterIndex = trimmed.indexOf('=');
    if (delimiterIndex < 0) continue;
    const key = trimmed.slice(0, delimiterIndex).trim();
    const value = trimmed.slice(delimiterIndex + 1).trim();
    if (!key) continue;
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

if (process.env.OPENAI_API_KEY === undefined && fs.existsSync(dotEnvPath)) {
  loadEnvFile(dotEnvPath);
}

if (process.env.OPENAI_API_KEY === undefined && fs.existsSync(siteEnvPath)) {
  loadEnvFile(siteEnvPath);
}

process.env.PORT = process.env.PORT || '4173';
process.env.OPENAI_BASE_URL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
process.env.OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

await import(pathToFileURL(path.join(rootDir, 'site', 'server.js')).href);
