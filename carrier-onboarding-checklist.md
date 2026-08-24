# Carrier Onboarding Checklist (Strict-Mode First)

## Global policy

- All API carriers must use strict normalization: unknown/ambiguous statuses resolve to `ERROR`.
- `NEEDS_MORE_INFO` must only be set when:
  - required field payload is present, or
  - status mapping explicitly signals missing information.
- Required field payload from carriers must be preserved in `requiredFieldsRaw` where available.
- Every onboarding must define a status/field smoke-test against `examples/qa-fixtures/fixtures.json`.
- Security requirement before enabling production credentials:
  - Secret storage in an approved secret manager.
  - Rotate client secrets after major config changes.
  - Enable request/response logging with PII redaction.

## Carrier-by-carrier onboarding

1) INSTABRAIN
- Type: `INSTABRAIN` (API)
- Known entry: Third-Party API docs / InstaBrain sandbox docs
- Required config:
  - `tokenUrl`
  - `apiBaseUrl`
  - `clientId`
  - `clientSecret`
  - `paths.auth`
  - `paths.quote`
  - `paths.startEApp`
  - `paths.status`
- Key statuses to validate in QA:
  - `APPROVED`, `REVIEW`, `DECLINED`, `PENDING`/`NEEDS_MORE_INFO` analogs
  - explicit `isDeclined: true` handling
- Go-live checks:
  - quote returns stable `quoteResponseId`
  - start/start-status map required fields consistently
  - unknown status returns `ERROR`

2) ETHOS
- Type: `ETHOS` (API)
- Known entry: Ethos developer API docs / partner portal
- Required config:
  - `apiBaseUrl`
  - `authUrl`
  - `clientId`
  - `clientSecret`
  - `clientTag` (if required)
  - `paths.quote`
  - `paths.startEApp`
  - `paths.status`
- Key statuses to validate in QA:
  - `approved`, `in_review`, `needs_more_info`, `declined`, `error`
  - `missingFields` payload shape
- Go-live checks:
  - `quoteUrl` is present for approved responses
  - missing-info responses include non-empty field list
  - unknown status returns `ERROR`

3) CHUBB
- Type: `CHUBB` (API)
- Known entry: Chubb Studio integration APIs
- Required config:
  - `apiBaseUrl`
  - `oauthUrl`
  - `oauthClientId`
  - `oauthClientSecret`
  - `partnerId` (if required by agreement)
  - `paths.quote`
  - `paths.startEApp`
  - `paths.status`
- Key statuses to validate in QA:
  - `approved`, `review`, `declined`, `pending`, `needs_more_info`
  - `missingRequirements` payload shape
- Go-live checks:
  - OAuth token acquisition is successful in staging
  - required fields detected in nested objects as needed
  - unknown status returns `ERROR`

4) COREBRIDGE
- Type: `COREBRIDGE` (API)
- Known entry: Corebridge API portal / partner contract
- Required config:
  - `apiBaseUrl`
  - `token`
  - `tokenHeader` (if used)
  - `apiVersion`
  - `paths.quote`
  - `paths.startEApp`
  - `paths.status`
- Key statuses to validate in QA:
  - `approved`, `pending_documents`, `review`, `declined`, `rejected`
  - `missingFields` payload shape
- Go-live checks:
  - auth header pattern and API version are pinned
  - quote identifiers are returned as expected
  - unknown status returns `ERROR`

5) Portal carriers (non-API in this version)
- Type: `PORTAL_FALLBACK`
- Carriers currently routed to portal:
  - Aetna
  - American Amicable
  - Americo
  - F & G
  - Foresters
  - Mutual of Omaha
  - National Life Group
  - Transamerica
- Requirements:
  - verify portal links are maintained in config
  - confirm whether eApp/login flow requires additional SSO/session preconditions
  - status polling remains out of scope (always `NOT_SUPPORTED`)
- Go-live checks:
  - link opens in partner environment
  - decision remains `NEEDS_MORE_INFO` with `eAppUrl`
  - operations are tracked in ticketing/CRM since no machine-readable status loop exists

## Recommended execution order

1. Complete environment secrets and partner access.
2. Add partner endpoints in config + mapping overrides.
3. Run `npm run qa:fixtures`.
4. Run 1-2 real-staging smoke requests per carrier per operation (`quote`, `startEApp`, `checkUnderwritingStatus`).
5. Sign-off with underwriting and compliance on `ERROR` handling behavior.
6. Verify `main` branch still requires **underwriting-preflight** and **release-gate** checks before merge.

## Rollback plan

- If any unknown status pattern appears in production, keep adapter in strict mode.
- Route that carrier to manual review queue for the impacted quote/session.
- Do not widen strictness to permissive fallback without explicit compliance approval.
