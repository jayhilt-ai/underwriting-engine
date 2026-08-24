# Security Hardening Plan (Practical Priority Matrix)

## Priority 1 (Implement now)

1. **Secrets discipline**
- Keep all secrets in `.env` (already .gitignore).
- Add environment loader checks and startup validation for required runtime vars (AI + carrier keys when enabled).
- Add `.env` permission recommendation: `chmod 600 .env`.

2. **Request validation + payload size limits**
- Enforce JSON body size limits (copilot API already has 64KB cap).
- Validate shape of `/api/copilot` request and required fields before OpenAI call.
- Validate underwriting-like payloads before status/quote calls.

3. **Outbound allowlist / trusted host control**
- Restrict underwriting HTTP requests to approved base URLs only.
- Fail fast on any URL that is not in allowlist.

4. **Redacted logging**
- Never log full access tokens, raw API keys, SSN, DOB, medical data, or free-form notes.
- Keep trace IDs and error categories only.

5. **Error-safe responses**
- No stack traces to users.
- Use bounded error codes (`UNDERWRITING_TIMEOUT`, `CARRIER_AUTH_FAILED`, etc.).

## Priority 2 (Next 2–3 sprints)

1. **Transport hardening**
- Enforce HTTPS for all external endpoints.
- Add strict TLS/cert checks (no bypass).

2. **Rate limiting + anti-abuse**
- IP/requester-based limits for `/api/copilot` and underwriting endpoints.
- Progressive backoff and lockout for repeated auth failures.

3. **Session / API auth for Copilot**
- Add API key or JWT for accessing copilot endpoint.
- Optional admin session gate for preview environments.

4. **Role-aware access**
- Add user/agent context to any UI/API action that can change client-facing state.

## Priority 3 (Longer-term)

1. **Secrets manager migration**
- Move prod secrets to managed secrets service.

2. **Data governance**
- Encryption at rest for any persisted lead/response payloads.
- Retention windows with delete/archival automation.

3. **Comprehensive dependency and audit controls**
- Dependency scanning + license/compliance checks.
- Scheduled vulnerability review and patch cadence.

## Tradeoff grid

- **Security depth vs time-to-market**
  - Do not gate all launches; keep a minimum viable security baseline and ship in phases.
- **PII protection vs debugging**
  - Redact by default; keep raw payload hash for correlation.
- **Auth friction vs adoption**
- Start with a simple API token for copilot first, then move to SSO.

## Immediate first-action checklist

- [ ] Add allowlist and env validation.
- [ ] Add structured logging with redaction.
- [ ] Add simple auth token for `/api/copilot`.
- [ ] Add monthly incident drill for 3 scenarios.

## Evidence bundle for compliance conversations

- [ ] `npm run qa:fixtures` pass screenshot/log
- [ ] Security baseline checklist signed weekly
- [ ] Incident drill log
- [ ] Manual queue handling record for `ERROR` cases
