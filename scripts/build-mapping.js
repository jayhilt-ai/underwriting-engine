const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const mapPath = path.resolve(root, 'examples/response-mapping.md');
const outPath = path.resolve(root, 'src/shared/carrier-mapping.generated.js');

function parseResponseMappingMarkdown(markdown) {
  const lines = markdown.split(/\r?\n/);
  const tableStart = lines.findIndex((line) => line.includes('| Carrier |'));
  if (tableStart < 0) return [];

  const rows = lines.slice(tableStart + 2).filter((line) => line.trim().startsWith('|') && line.trim().endsWith('|'));

  return rows
    .map((line) => {
      const cols = line
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());
      if (cols.length < 7) return null;

      const [carrier, rawStatus, declined, quoteId, policyId, eApp, required] = cols;
      return {
        carrier,
        rawStatusPaths: splitOrEmpty(rawStatus),
        requiredFieldPaths: splitOrEmpty(required),
        quoteIdPath: splitOrEmpty(quoteId)[0],
        policyIdPath: splitOrEmpty(policyId)[0],
        eAppPath: splitOrEmpty(eApp)[0],
      };
    })
    .filter(Boolean);
}

function splitOrEmpty(value) {
  return value
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
}

const markdown = fs.readFileSync(mapPath, 'utf8');
const rows = parseResponseMappingMarkdown(markdown);

const base = {
  PORTAL_FALLBACK: {
    rawStatusPaths: [],
    declinedSignals: [],
    needsMoreInfoSignals: [],
    requiredFieldPaths: [],
    decisionMap: {},
    quoteIdPath: 'quoteId',
    policyIdPath: 'policyId',
    eAppPath: 'eAppUrl',
  },
};

for (const row of rows) {
  base[row.carrier] = {
    ...base[row.carrier],
    rawStatusPaths: row.rawStatusPaths,
    requiredFieldPaths: row.requiredFieldPaths,
    quoteIdPath: row.quoteIdPath,
    policyIdPath: row.policyIdPath,
    eAppPath: row.eAppPath,
  };
}

fs.writeFileSync(
  outPath,
  `export const carrierNormalizationConfig = ${JSON.stringify(base, null, 2)};\n`,
  'utf8',
);

console.log(`Wrote ${outPath}`);
