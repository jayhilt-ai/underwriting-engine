# Carrier API Onboarding Tracker (Template)

Use this to track readiness before moving a carrier from staging to production.

## Carrier
- Name:
- Owner:
- Carrier type:
  - [ ] API
  - [ ] Portal-only (fallback)
- Business owner:
- Engineering owner:
- Compliance owner:

## Status
- Last updated:
- Current phase:
  - [ ] Discovery
  - [ ] Credentials staged
  - [ ] Mapping/configured
  - [ ] Integration smoke tested
  - [ ] Compliance sign-off
  - [ ] Production-ready

## Credentials / environment
- `clientId` / `clientSecret` stored in vault:
  - [ ] Yes
  - [ ] No
- OAuth/token config documented:
  - [ ] Yes
  - [ ] No
- `apiBaseUrl`, `paths`, and headers documented:
  - [ ] Yes
  - [ ] No

## Validation evidence
- Merge safety / branch checks:
  - [ ] `main` branch protection requires underwriting preflight and release-gate checks
- Fixture validation run (`npm run qa:fixtures`):
  - [ ] Passed
  - [ ] Failed (add notes)
- Staged carrier QA (`STAGED_CARRIERS=... npm run qa:staged`):
  - [ ] Completed
  - [ ] Failed (add notes)
- Staged carriers used:
  - [ ] INSTABRAIN
  - [ ] ETHOS
  - [ ] CHUBB
  - [ ] COREBRIDGE
- Staging quotes tested:
  - [ ] Approved
  - [ ] Needs more info
  - [ ] Declined
  - [ ] Unknown status mapped to ERROR
- Status polling tested (`checkUnderwritingStatus`):
  - [ ] Yes
  - [ ] Not applicable (portal fallback)
- Logging/observability:
  - Request-id propagation:
    - [ ] Yes
    - [ ] No
  - PII redaction in logs:
    - [ ] Yes
    - [ ] No

## Production controls
- Fail-closed behavior confirmed (unknown status => `ERROR`):
  - [ ] Yes
  - [ ] No
- Retry/backoff policy reviewed:
  - [ ] Yes
  - [ ] No
- Error routing to manual review:
  - [ ] Enabled
  - [ ] Not enabled

## Risks & blockers
- ...

## Sign-off
- Engineering:
  - Name / Date / Status:
- Compliance:
  - Name / Date / Status:
- Operations:
  - Name / Date / Status:

## Notes
- Link to fixtures used:
- Link to runbook/run test logs:
