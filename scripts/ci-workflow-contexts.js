import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workflowsDir = path.resolve(__dirname, '../.github/workflows');

if (!fs.existsSync(workflowsDir)) {
  console.error(`No workflows directory found: ${workflowsDir}`);
  process.exit(1);
}

const files = fs
  .readdirSync(workflowsDir)
  .filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'))
  .sort();

if (files.length === 0) {
  console.error(`No workflow files found in ${workflowsDir}`);
  process.exit(1);
}

const extracted = files.map((file) => {
  const content = fs.readFileSync(path.resolve(workflowsDir, file), 'utf8');
  const nameMatch = /^name:\s*(.+?)\s*$/m.exec(content);
  const pushMatch = /^\s*push:/m.test(content);
  const prMatch = /^\s*pull_request:/m.test(content);

  return {
    file,
    workflow: nameMatch ? nameMatch[1].trim().replace(/^['"]|['"]$/g, '') : path.basename(file, path.extname(file)),
    hasPush: !!pushMatch,
    hasPullRequest: !!prMatch,
  };
});

console.log('GitHub workflow check contexts to use in branch protection:');
for (const entry of extracted) {
  const triggers = [];
  if (entry.hasPush) triggers.push('push');
  if (entry.hasPullRequest) triggers.push('pull_request');
  const triggersText = triggers.length > 0 ? ` (triggers: ${triggers.join(', ')})` : '';
  console.log(`- ${entry.workflow}${triggersText}`);
  console.log(`  file: ${entry.file}`);
}

console.log('');
console.log('CLI-ready check contexts:');
console.log(`required_status_checks[contexts]: [${extracted.map((entry) => `'${entry.workflow}'`).join(', ')}]`);
console.log('');
console.log('Suggested branch protection API command:');
console.log('gh api --method PUT repos/<owner>/<repo>/branches/main/protection --field enforce_admins=false --field required_pull_request_reviews=... --field required_status_checks=' +
  `'` + "{\"strict\":true,\"contexts\":" + JSON.stringify(extracted.map((entry) => entry.workflow)) + `}` + `'` + ' --field restrictions=null');
