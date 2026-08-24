import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeCarrierResponse } from '../src/shared/normalization.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesPath = path.resolve(__dirname, '../examples/qa-fixtures/fixtures.json');

const KNOWN_PRICE_KEYS = ['price', 'premium', 'monthlyPremium', 'quoteAmount', 'rate', 'amount'];

async function main() {
  const rawFixtures = fs.readFileSync(fixturesPath, 'utf8');
  const fixtures = JSON.parse(rawFixtures);
  const carriersArg = process.argv
    .find((arg) => arg.startsWith('--carriers='))
    ?.split('=')[1]
    ?.split(',')
    .map((carrier) => carrier.trim())
    .filter(Boolean);

  const stagedArg = process.env.STAGED_CARRIERS?.trim();
  const selectedCarriers = carriersArg ?? (stagedArg ? stagedArg.split(',').map((carrier) => carrier.trim()).filter(Boolean) : undefined);

  const activeFixtures = selectedCarriers
    ? fixtures.filter((fixture) => selectedCarriers.includes(fixture.carrier))
    : fixtures;

  if (!Array.isArray(activeFixtures) || activeFixtures.length === 0) {
    const requested = selectedCarriers ? selectedCarriers.join(',') : 'none';
    console.error(`No fixtures found for selected carriers: ${requested}`);
    process.exit(1);
  }

  const seen = new Set<string>();
  let failed = 0;
  const carrierCounts = new Map<string, { total: number; failed: number }>();

  activeFixtures.forEach((fixture, index) => {
    if (!fixture.carrier || !fixture.scenario || !fixture.apiMethod || !fixture.raw || !fixture.expected) {
      failed += 1;
      console.error(`\n❌ Fixture #${index + 1} is invalid shape`);
      return;
    }

    const key = `${fixture.carrier}::${fixture.scenario}`;
    if (seen.has(key)) {
      failed += 1;
      console.error(`\n❌ Duplicate fixture key found: ${key}`);
      return;
    }
    seen.add(key);

    const count = carrierCounts.get(fixture.carrier) ?? { total: 0, failed: 0 };
    count.total += 1;
    carrierCounts.set(fixture.carrier, count);

    const normalized = normalizeCarrierResponse(fixture.carrier, fixture.raw, 'ERROR');
    const expected = fixture.expected || {};
    const hasRawRequiredFields = detectRawRequiredFields(fixture.raw);
    const observed = {
      decision: normalized.decision,
      requiredFieldCount: normalized.requiredFields.length,
      hasRawRequiredFields,
      hasPrice: hasPriceLikeField(fixture.raw),
      hasQuoteId: !!normalized.quoteId,
      hasPolicyId: !!normalized.policyId,
      hasEAppUrl: !!normalized.eAppUrl,
    };

    const assertions = [
      {
        pass: observed.decision === expected.decision,
        label: `decision should be ${expected.decision}`,
        observed: observed.decision,
      },
      {
        pass: observed.requiredFieldCount === expected.requiredFieldCount,
        label: `requiredFieldCount should be ${expected.requiredFieldCount}`,
        observed: observed.requiredFieldCount,
      },
      {
        pass: hasRawRequiredFields === expected.hasRawRequiredFields,
        label: `hasRawRequiredFields should be ${expected.hasRawRequiredFields}`,
        observed: observed.hasRawRequiredFields,
      },
      {
        pass: observed.hasQuoteId === expected.hasQuoteId,
        label: `has quoteId should be ${expected.hasQuoteId}`,
        observed: observed.hasQuoteId,
      },
      {
        pass: observed.hasPolicyId === expected.hasPolicyId,
        label: `has policyId should be ${expected.hasPolicyId}`,
        observed: observed.hasPolicyId,
      },
      {
        pass: observed.hasEAppUrl === expected.hasEAppUrl,
        label: `has eAppUrl should be ${expected.hasEAppUrl}`,
        observed: observed.hasEAppUrl,
      },
      {
        pass: observed.hasPrice === expected.hasPrice,
        label: `hasPrice should be ${expected.hasPrice}`,
        observed: observed.hasPrice,
      },
    ];

    const failedAssertions = assertions.filter((a) => !a.pass);
    if (failedAssertions.length > 0) {
      failed += 1;
      const summary = carrierCounts.get(fixture.carrier);
      if (summary) summary.failed += 1;
      console.error(`\n❌ Fixture #${index + 1} failed: ${fixture.carrier} / ${fixture.scenario}`);
      failedAssertions.forEach((item) => console.error(` - ${item.label} (got: ${item.observed})`));
      console.error(`   raw: ${JSON.stringify(normalized)}`);
    }
  });

  if (failed > 0) {
    console.error(`\nFixture run failed: ${failed}/${activeFixtures.length} failed.`);
    console.log('Carrier breakdown:');
    for (const [carrier, count] of [...carrierCounts.entries()].sort()) {
      console.log(` - ${carrier}: ${count.failed}/${count.total}`);
    }
    process.exit(1);
  }

  console.log('Carrier breakdown:');
  for (const [carrier, count] of [...carrierCounts.entries()].sort()) {
    console.log(` - ${carrier}: ${count.failed}/${count.total}`);
  }
  console.log(`✅ Fixture run passed: ${activeFixtures.length}/${activeFixtures.length}`);
  if (selectedCarriers) {
    console.log(`Filtered carriers: ${selectedCarriers.join(',')}`);
  }
}

function hasPriceLikeField(raw) {
  if (!raw || typeof raw !== 'object') return false;
  return KNOWN_PRICE_KEYS.some((key) => {
    const value = raw[key];
    return value !== undefined && value !== null && Number.isFinite(Number(value));
  });
}

function detectRawRequiredFields(raw) {
  const keys = ['requiredFields', 'requiredRequirements', 'requiredFieldsList', 'requiredInfo', 'missingRequirements', 'missingFields', 'requiredFieldList'];
  if (!raw || typeof raw !== 'object') return false;
  return keys.some((key) => {
    const value = raw[key];
    if (Array.isArray(value)) return value.length > 0;
    if (value && typeof value === 'object') return Object.keys(value).length > 0;
    return value !== undefined && value !== null;
  });
}

main().catch((error) => {
  console.error('Unable to run QA fixture pack:', error?.message ?? error);
  process.exit(1);
});
