# Product Guardrails, Tradeoffs, and Next Step (v1)

## Core rule (non-negotiable)

- **Strict mode remains on for all API carriers**: unknown/unmapped statuses must resolve to `ERROR` and route to review/manual workflows.
- **Security-first by default**: no new credential or personal data in code repos, logs, or client-visible output.
- **No silent fallback**: if the platform cannot explain a decision confidently, it must surface that explicitly.

## Current impact view (what this drives)

1. **Agent time**
   - Faster triage by auto-classifying carriers as `APPROVED / NEEDS_MORE_INFO / DECLINED / ERROR / NOT_SUPPORTED`.
   - Less back-and-forth when required fields are clearly surfaced.

2. **Compliance risk reduction**
- Deterministic mapping and fixture-backed validation reduce incorrect status claims.
- Unknown statuses become `ERROR` and do not get hidden as green statuses.

3. **Growth readiness**
- Clear onboarding/launch checklist per carrier supports predictable rollout.
- Prompt pack + AI copilot workflow reduces process drift as team scales.

## Security impact per major area

- **High impact**: API keys, environment loading, endpoint calls, and logging.
- **Medium impact**: UI exposure of operational data and AI response trust boundaries.
- **Medium/low impact**: branding and UI polish.

## Tradeoffs to keep explicit

1. **Strict mode vs conversion speed**
   - Tradeoff: strict mode may produce more `ERROR` responses during carrier schema drift.
   - Why this is right: avoids false approvals and protects clients/agents.
   - Mitigation: fast incident drill + manual queue.

2. **AI assistance vs control**
- Tradeoff: faster messaging drafts vs risk of overconfident or policy-unsafe language.
- Mitigation: structured prompts + human action-required checklist + no direct final-terms claims.

3. **Speed of rollout vs hardening depth**
- Tradeoff: launch quickly or perfect defenses first.
- Mitigation: ship in phases with security baselines as a mandatory gate.

## Smallest next step now (before adding new features)

1. Add one **incident response playbook** (created in this phase).
2. Add a minimal security hardening baseline:
   - request size limits
   - API endpoint allowlist
   - redaction logging
3. Add a one-click command flow from `.env` with required keys only.
4. Enforce `QA Preflight` as a required check on `main` branch.

## Smallest verification

Run this checklist after each change:

- [ ] Can the system return `ERROR` for at least one intentionally unknown status in fixtures?
- [ ] Does `npm run qa:fixtures` still pass?
- [ ] Can I trace one `ERROR` case to a manual follow-up task without exposing raw secrets?
- [ ] Are keys hidden from logs and git history?

## Why this remains diamond-level

- You are optimizing for trust, not novelty.
- You made a good foundation: strict mode + carrier contracts + AI assist + operational structure.
- The next wins come from disciplined operations, not extra features.
