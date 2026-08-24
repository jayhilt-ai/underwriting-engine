# Underwriting Engine

A lightweight carrier-agnostic underwriting integration layer for quote/eApp/status flows.

## Carriers included

- `INSTABRAIN` (API-first)
- `ETHOS` (API-first)
- `CHUBB` (API-first via Chubb Studio APIs)
- `COREBRIDGE` (API access via Corebridge API portal)
- `PORTAL_FALLBACK` for all non-API carriers (Aetna, American Amicable, Americo, F&G, Foresters, Mutual of Omaha, National Life Group, Transamerica)

## Install / build

```bash
npm install
npm run build
```

## Endpoint notes (production wiring)

- InstaBrain: use documented endpoints from `api-docs.instabrainsandbox.io` (under Third Party APIs):
  - auth: `POST /auth/token` on your token base URL
  - quote: `POST /api/ThirdPartyIbGigdbQuote/get`
  - start: `POST /api/ThirdPartyGigdbApplication/start-application`
  - status: currently documented as application status endpoint exposed by your environment
- Chubb and Corebridge/Ethos: API categories are available through their developer portals, and endpoint paths are partner+package specific. Configure those paths in the runtime config `paths` block rather than hardcoding.

## Example config with endpoint overrides

```ts
const engine = new UnderwritingEngine({
  instabrain: {
    tokenUrl: 'https://api.instabrainsandbox.io',
    apiBaseUrl: 'https://api.instabrainsandbox.io',
    clientId: process.env.INSTABRAIN_CLIENT_ID!,
    clientSecret: process.env.INSTABRAIN_CLIENT_SECRET!,
    paths: {
      auth: '/auth/token',
      quote: '/api/ThirdPartyIbGigdbQuote/get',
      startEApp: '/api/ThirdPartyGigdbApplication/start-application',
      status: '/api/ThirdPartyFinalExpenseApplication/get-application-status',
    },
  },
  chubb: {
    apiBaseUrl: 'https://api.studio.chubb.com',
    oauthClientId: process.env.CHUBB_CLIENT_ID!,
    oauthClientSecret: process.env.CHUBB_CLIENT_SECRET!,
    oauthUrl: 'https://api.studio.chubb.com/oauth/token',
    paths: {
      quote: '/v1/quotes',
      startEApp: '/v1/eapp/start',
      status: '/v1/applications/{id}/status',
    },
  },
  corebridge: {
    apiBaseUrl: 'https://api-portal.corebridge.net',
    token: process.env.COREBRIDGE_TOKEN!,
    tokenHeader: 'Authentication-Token',
    apiVersion: 'v3.0',
    paths: {
      quote: '/quotes',
      startEApp: '/eapps/start',
      status: '/quotes/{id}/status',
    },
  },
  ethos: {
    apiBaseUrl: 'https://api.ethos.network',
    authUrl: 'https://auth.ethos.network/oauth/token',
    clientId: process.env.ETHOS_CLIENT_ID!,
    clientSecret: process.env.ETHOS_CLIENT_SECRET!,
    clientTag: 'underwriting-engine',
    paths: {
      quote: '/v1/quotes',
      startEApp: '/v1/eapp',
      status: '/v1/applications/{id}/status',
    },
  },
});
```

## Quick start examples

- [Request sample](/Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine/examples/request-sample.json)
- [Response mapping reference](/Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine/examples/response-mapping.md)
- [Environment template](/Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine/examples/env.template)

## Runtime normalization helper

The module now includes shared normalization logic in
`src/shared/normalization.ts`:

- `normalizeCarrierResponse(carrier, raw)`
  - Returns normalized `decision` and normalized `requiredFields`
  - Returns `requiredFieldsRaw` (full provider objects before compression)
  - Applies carrier-specific rules (`status` mapping, explicit decline checks, missing field mapping)
  - In strict mode, unknown/ambiguous statuses map to `ERROR`
- `normalizeCarrierResponseFields(carrier, raw)`
  - Returns normalized `requiredFields` + `requiredFieldsRaw`
- `parseResponseMappingMarkdown(markdown)`
  - Parses the mapping table in `examples/response-mapping.md`
- `buildConfigFromMarkdown(markdown)`
  - Produces a carrier config object you can use to drive/override normalizer behavior

### Script: convert docs to generated config

Run:

```bash
node scripts/build-mapping.js
```

This script reads `examples/response-mapping.md` and writes:

- `src/shared/carrier-mapping.generated.js`

You can wire this generated file into your adapter initialization in future steps if you want all mapping changes to be driven by the markdown spec.

## QA fixture validation

Fixture pack:

- `examples/qa-fixtures/fixtures.json`
- `examples/qa-fixtures/fixture-schema.json`

Run:

```bash
npm run qa:fixtures

# Run only selected carriers
npm run qa:carriers -- --carriers=CHUBB,ETHOS

# Run staged carriers from environment variable
STAGED_CARRIERS=CHUBB,ETHOS,COREBRIDGE npm run qa:staged

# Run staged carriers via npm arg
npm run qa:staged --carriers=CHUBB,ETHOS,COREBRIDGE

# End-to-end onboarding preflight (baseline + optional staged checks)
npm run qa:preflight
# require tracker-driven staged run and pass explicit tracker path
npm run qa:preflight -- --require-staged --tracker=./onboarding-tracker-template.md

# CI: preflight is also available as a GitHub Action (`.github/workflows/qa-preflight.yml`)
# machine-readable output for CI/local
npm run qa:preflight -- --json

# Release gate workflow is available (`.github/workflows/release-gate.yml`) and should pass alongside preflight
npm run qa:preflight -- --json

# Inspect branch protection contexts from local workflow definitions
npm run ci:contexts

# Preview and apply branch protection for main (uses gh CLI)
npm run branch:protection:apply -- --dry-run
npm run branch:protection:apply -- --apply

# Run staged carriers from onboarding tracker checklist
npm run qa:staged:tracker

# Optional: run from a specific tracker file
TRACKER_PATH=./onboarding-tracker-template.md npm run qa:staged:tracker

You can use checked shorthand in your tracker (examples): `IB`, `ETH`, `CH`, `CB`.
Unknown values fail the run fast with a clear allowed-value message.
```

The runner checks:

- normalized decision
- required field counts
- whether raw required-field payload exists
- presence of quoteId, policyId, eAppUrl, and a price-like field in the raw payload

## AI Copilot site (v1)

Run the working copilot website:

```bash
PORT=4173 \
OPENAI_API_KEY=sk-... \
OPENAI_MODEL=gpt-4o-mini \
npm run site
```

One-liner from project root:

```bash
cd /Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine && OPENAI_API_KEY=YOUR_OPENAI_KEY npm run site:local
```

If you prefer automatic env loading from files:

```bash
cd /Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine && npm run site:env
```

Set up local env once:

```bash
cd /Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine
cp .env.example .env
# fill OPENAI_API_KEY and any carrier credentials you use
```

`site:env` loads vars in this order:
- `./.env` (if present)
- `examples/env.template` (fallback)

When `COPILOT_SHARED_SECRET` is set in env, include:

```bash
Authorization: Bearer <token>
```

header in `/api/copilot` calls.

Endpoints:
- `http://localhost:4173/` → web chat UI
- `POST /api/copilot` with `{ "message": "...", "context": {...} }`

If `OPENAI_API_KEY` is not set, the endpoint returns a safe configuration notice.

## Carrier onboarding

- [Carrier onboarding checklist](./carrier-onboarding-checklist.md)
- [Onboarding tracker template](./onboarding-tracker-template.md)

## Prompt pack

- [Prompt pack for secure, fast, diamond-level execution](/Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine/prompt-pack.md)

## Execution and operations docs

- [Guardrails + priorities](/Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine/operations/guardrails-and-priority.md)
- [Incident response playbook](/Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine/operations/incident-response-playbook.md)
- [Security hardening priority plan](/Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine/operations/security-hardening-priority-plan.md)
- [Branch protection setup](/Users/jasonhilton/Documents/Codex/2026-08-23/build-x20/outputs/underwriting-engine/operations/branch-protection-checklist.md)

## Usage

```ts
import { UnderwritingEngine, UnderwritingRequest } from './dist/underwriting.js';

const engine = new UnderwritingEngine({
  instabrain: {
    tokenUrl: 'https://api.instabrain.com',
    apiBaseUrl: 'https://api.instabrainsandbox.io',
    clientId: process.env.INSTABRAIN_CLIENT_ID!,
    clientSecret: process.env.INSTABRAIN_CLIENT_SECRET!,
  },
  ethos: {
    apiBaseUrl: 'https://api.ethos.network',
    clientId: process.env.ETHOS_CLIENT_ID!,
    clientSecret: process.env.ETHOS_CLIENT_SECRET!,
  },
  chubb: {
    apiBaseUrl: 'https://api.chubb.com',
    oauthClientId: process.env.CHUBB_CLIENT_ID!,
    oauthClientSecret: process.env.CHUBB_CLIENT_SECRET!,
    partnerId: process.env.CHUBB_PARTNER_ID!,
  },
  corebridge: {
    apiBaseUrl: 'https://api.corebridgefinancial.com',
    token: process.env.COREBRIDGE_TOKEN!,
    apiVersion: 'v3.0',
  },
  portalLinks: {
    AETNA: 'https://www.aetna.com/aimmanageaccount/login?identityTransaction=...'
  },
});

const req: UnderwritingRequest = {
  requestId: 'REQ-12345',
  carrier: 'ETHOS',
  applicant: {
    firstName: 'Alex',
    lastName: 'Stone',
    dob: '1988-04-10',
    state: 'CA',
    smokingStatus: 'non-smoker',
  },
  coverage: {
    amount: 500000,
    termYears: 20,
    coverageType: 'term',
    premiumMode: 'monthly',
  },
};

const quote = await engine.quote(req);
console.log(quote);
```

## Contract

Each adapter implements:

- `quote(input)`
- `startEApp(input)`
- `checkUnderwritingStatus({ carrier, carrierApplicationId, policyId?, quoteId? })`

Response includes:
- `decision`: `APPROVED | PENDING | NEEDS_MORE_INFO | DECLINED | NOT_SUPPORTED | ERROR`
- optional `quoteId`, `policyId`, `eAppUrl`, `requiredFields`, `price`, `error`, `raw`

## Notes

- This is a starter implementation: endpoint paths and payload fields are intentionally centralized and can be updated quickly for production contracts.
- For portal-only carriers, `quote`/`startEApp` returns a carrier-specific link with `NEEDS_MORE_INFO` and no automated status polling.

## Strict-mode rule (default)

- `normalizeCarrierResponse(..., fallback='ERROR')` is used by all API adapters.
- This means any unknown or unmapped status is treated as `ERROR`.
- `NEEDS_MORE_INFO` is only returned when required fields are detected or explicit status signals indicate more information is required.
- Raw provider field payloads are preserved in `requiredFieldsRaw` for audit/debug.
