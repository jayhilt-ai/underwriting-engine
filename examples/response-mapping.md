# Carrier response normalization map

This sheet helps reconcile each carrier’s raw fields to the common `UnderwritingResponse` contract.

| Carrier | Raw status field(s) | Declined hints | Quote ID field | Policy/Application ID field | eApp fields | Missing fields
|---|---|---|---|---|---|---|
| INSTABRAIN | `status`, `isDeclined`, optional `isQuoteChanged` | `isDeclined === true` or text contains `decline` | `quoteResponseId` | `applicationId` | `eAppUrl`, `agentLink`, `applicantLink`, `eAppAgentLink` | `requiredFields[]` |
| ETHOS | `decision` or `status` | `decision` text contains `decline`/`rejected` | `quoteId` or `id` | `applicationId` | `quoteUrl` | `missingFields[]` |
| CHUBB | `decision` or `status` | `decision` text contains `decline` | `quoteId` or `id` | `applicationId` | `quoteUrl` | `missingRequirements[].code` |
| COREBRIDGE | `decision` or `status` | `decision` text contains `decline` | `quoteId` | `applicationId` | `eAppUrl` | `missingFields[]` |
| PORTAL_FALLBACK | Not applicable (portal-only) | Not applicable | Not available | Not available | Provided portal URL | Carrier login links only |

# Quick normalize strategy

Use `normalizeDecision()` first, then apply these overrides:

- If raw payload has an explicit decline signal (for example `isDeclined: true`) then force `DECLINED`.
- If `missingFields` / `requiredFields` / `missingRequirements` has values, use `NEEDS_MORE_INFO` and include those values in `requiredFields`.
- If quote call succeeded but underwriting has not completed, return `PENDING`.

# Carrier-specific request templates

- InstaBrain example payload in [request-sample.json](./request-sample.json)
- Ethos/Chubb/Corebridge are mapped to common `UnderwritingRequest`; per-carrier field naming handled in adapters.

# Example config defaults checklist

- Keep secrets in env vars (never hardcode).
- Use `paths` to override `/quote`, `/startEApp`, `/status` per integration contract.
- Prefer dedicated `oauthUrl`, `authUrl`, and `tokenHeader` values from each onboarding package.
