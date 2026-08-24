# Incident Response Playbook (v1)

## Severity levels

- **SEV-3**: Minor disruption, no client-facing impact.
- **SEV-2**: Feature degraded for one carrier or a portion of clients.
- **SEV-1**: Widespread impact or potential client harm.

## Incident 1: API auth outage

### Symptoms
- `quote`/`startEApp`/`status` requests fail with 401/403/invalid token.
- Increased `ERROR` for one or more carriers.

### Immediate actions
1. Verify partner status page or maintenance notice.
2. Confirm credentials in secret store and token generation path.
3. Pause writes for affected carrier (keep read-only fallback).
4. Route all affected requests to manual review queue with reason `carrier_auth_issue`.
5. Notify operations + owner in first 15 minutes.

### Recovery checks
- Successful token retrieval and one successful health quote.
- `ERROR` dropback to normal for affected endpoint.

### Rollback/containment
- Disable carrier integration in runtime config if outage exceeds 20 minutes and retries remain high.

## Incident 2: Unknown status spike (mapping drift)

### Symptoms
- Sudden increase in `ERROR` with `decision=ERROR`, especially after carrier release or schema change.

### Immediate actions
1. Capture 20+ raw response samples for unknown statuses.
2. Confirm if provider announced schema updates.
3. Add temporary manual exception mapping only after compliance and support sign-off.
4. Increase incident queue priority for `ERROR` cases.

### Recovery checks
- Unknown mapping rate back to normal baseline.
- `qa:fixtures` + one targeted contract test passes.

### Rollback/containment
- If mapping ambiguity threatens incorrect advice, keep strict behavior and avoid permissive fallback.

## Incident 3: AI mis-response / unsafe suggestion

### Symptoms
- AI returns non-compliant wording, fabricated claim, or unsafe recommendation.

### Immediate actions
1. Disable AI assist in channel (feature flag) within 10 minutes.
2. Freeze outbound use; switch agents to template-only mode.
3. Review last 20 AI prompts + outputs.
4. Identify missing constraints in system prompt.

### Recovery checks
- New system prompt/prompt guardrails applied.
- One sample from each scenario: no hallucinated policy guarantees.

### Rollback/containment
- Keep AI enabled only with explicit manual edit in all customer-facing messages until sign-off.

## Escalation path

1. On-call agent or builder
2. Compliance/Operations owner
3. Vendor carrier escalation contact
4. Founder/CTO decision for hard stops or manual-only mode

## Required after every incident

- Create a post-incident note with:
  - timeline
  - root cause
  - remediation
  - action items
  - prevention tasks with owner + date

## Dry run cadence

- Run this playbook at least once per month:
  - 1 auth outage scenario
  - 1 unknown status spike scenario
  - 1 AI mis-response scenario
