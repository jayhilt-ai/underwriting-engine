# Agent Copilot — Prompt Pack (Diamond-Level Build)

Use this as your command set.  
Copy/paste one prompt at a time into your workflow and run them in order.

> You’re a busy active agent, so each prompt is practical, concise, and outcome-driven.

## 1) Vision + Product Guardrails (start each session)

**Prompt**
`I want to build an underwriting + CRM platform that is safe, fast, and easy to use for agents. My rules: strict mode is always on for API carriers, manual fallbacks for unknown responses, and everything must be secure by design. Before suggesting any change, show risks and tradeoffs, then propose the smallest next step to move toward production.`

**Expected output**
- 1) business impact
- 2) security impact
- 3) implementation step
- 4) next verification step

---

## 2) Strict Underwriting QA Prompt

**Prompt**
`Generate 12 additional QA fixtures for INSTABRAIN/ETHOS/CHUBB/COREBRIDGE covering: unknown status, malformed response, missing IDs, explicit declines, and mixed-case status values. Keep strict-mode behavior where unknown status = ERROR.`

**Expected output**
- A fixture JSON block with decision expectations
- Specific edge-case names and why each matters

---

## 3) Carrier API Readiness Prompt (per carrier)

**Prompt**
`Create a go-live readiness checklist for [CARRIER_NAME], using this project’s strict-mode standard. Include: API contract confidence, status mapping risks, required fields, timeout behavior, manual-queue handoff rules, and a weekly monitoring KPI list.`

**Expected output**
- 1-page checklist for that carrier
- Launch/no-launch decision criteria

---

## 4) Security Hardening Prompt (must-run first)

**Prompt**
`Assume I’m deploying this as a small team. Give me a secure-by-design plan for: .env management, endpoint allowlisting, request validation, rate limiting, logging redaction, and API key handling. Prioritize controls that stop real-world abuse quickly and rank by implementation effort.`

**Expected output**
- Priority 1-2-3 controls
- What to add now vs later
- Copy-paste checklist

---

## 5) SQL/PII Safety Prompt for CRM Layer

**Prompt**
`Design a CRM data model for leads and underwriting with PII-safe handling. Include: immutable audit fields, status transitions, required follow-up tasks, and redaction rules for logs. Keep it minimal-v1 and production-safe.`

**Expected output**
- Core tables/entities
- Retention and redaction rules
- Example audit schema

---

## 6) AI Copilot Persona + Tone Prompt (for all client-facing drafts)

**Prompt**
`You are my agent writing assistant. Produce a short, warm, clear outreach message to a client who is in NEEDS_MORE_INFO due to required docs. Keep regulatory caution, avoid over-promising, and provide exactly 3 action options the client can choose from. Include subject line and message body.`

**Expected output**
- 1 subject line
- 1 short body
- 3 explicit next action choices

---

## 7) AI Copilot Workflow Prompt (for your team)

**Prompt**
`I need an agent-focused summary of this lead context: {context}. Generate: 
1) one-line risk summary, 
2) three likely next best actions, 
3) one call script of 45 seconds, 
4) one email draft.`

**Expected output**
- Strictly ordered with no unsupported facts
- No policy guarantees, only best-effort assistance

---

## 8) “No Hallucinations” System Prompt for Site AI

**Prompt**
`When context is missing, respond with: “I can help, but this needs manual review.” Then list what input is needed before giving next guidance.`

**Expected output**
- Safety-first behavior for unclear carrier decisions
- Explicit escalation path

---

## 9) Carrier Mapping Drift Prompt

**Prompt**
`Audit the normalization map and identify status/field mismatches across INSTABRAIN, ETHOS, CHUBB, COREBRIDGE. For each mismatch, propose a deterministic rule and a fixture to lock it in.`

**Expected output**
- Carrier-by-carrier diff list
- Concrete mapping updates
- Fixture additions

---

## 10) Pipeline + Operations Prompt

**Prompt**
`Create a 30/60/90 day roadmap for this platform with milestones in: API reliability, CRM workflow, AI adoption, compliance, and agent happiness. Make each milestone measurable with success metrics and a “done” definition.`

**Expected output**
- Quarterly roadmap with dates/outputs
- Concrete metrics per milestone

---

## 11) Conversation Upgrade Prompt (for your team to improve family time)

**Prompt**
`Rewrite the current client follow-up sequence to be more intentional and time-efficient for agents: fewer steps, clearer emotional tone, more trust. Preserve compliance language and reduce friction for clients who need docs.`

**Expected output**
- 5-step follow-up flow
- Suggested CRM note template per step

---

## 12) Incident Response Prompt

**Prompt**
`Write a short incident response playbook for these cases: API auth outage, unknown status spike, and AI mis-response risk. Include immediate actions, owner roles, client-safe messaging, and recovery checks.`

**Expected output**
- Severity-by-severity runbook
- Decision tree for rollback/manual queue

---

## 13) Onboarding + Handoff Prompt (what you do every morning)

**Prompt**
`Give me a 10-minute daily operating prompt: what to check first, what to ask AI for, what to ignore, and what to ship safely by end of day in this underwriting+AI CRM.`

**Expected output**
- Simple daily checklist
- 1 decision gate per hour

---

## 14) UI Prompts (site + app feel)

**Prompt**
`Generate 5 CTA copy options for an agent dashboard button set: “Draft Follow-Up,” “Flag for Manual Review,” “View Carrier Queue,” “Open Lead Timeline,” and “Copy Compliance Note.” Make each copy concise, serious, and non-salesy.`

**Expected output**
- UX copy list
- Tone guide for trust and clarity

---

## 15) Prompt for your own future self (debugging)

**Prompt**
`I'm seeing unexpected behavior around [issue]. Summarize likely causes in three buckets: data, mapping, and infrastructure. For each bucket, give the first 3 checks to isolate in under 15 minutes.`

**Expected output**
- Fast diagnostic path
- What to log
- What to rollback if needed

---

## 16) Security-first deployment prompt (recommended weekly)

`Run a weekly security review with this structure:
1) secrets check
2) endpoint policy check
3) rate-limit audit
4) redaction audit
5) dependency/update status
6) quick incident drill
For each item, give me pass/fail and next action.`

---

## How to use this pack

1) Pick one prompt.
2) Paste into the AI with your real context.
3) Execute one result immediately.
4) Capture output in your tracking docs.
5) Move to next prompt only when the previous one is done.

This is how you keep moving like a founder without burning out.
