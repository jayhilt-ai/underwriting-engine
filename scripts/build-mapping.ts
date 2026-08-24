import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { buildConfigFromMarkdown } from '../src/shared/normalization';

const root = resolve(__dirname, '..');
const mapPath = resolve(root, 'examples/response-mapping.md');
const outPath = resolve(root, 'src/shared/carrier-mapping.generated.ts');

const markdown = readFileSync(mapPath, 'utf8');
const config = buildConfigFromMarkdown(markdown);

const content = `export const carrierNormalizationConfig = ${JSON.stringify(config, null, 2)} as const;\n`;

writeFileSync(outPath, content, 'utf8');
console.log(`wrote ${outPath}`);
