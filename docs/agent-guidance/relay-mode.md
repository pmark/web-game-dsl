<!-- ARCADIA_CONTEXT_START -->
# Detailed Way guidance: Relay mode

> This Project does not deliver arcadia-relay or its runtime dependencies. The linked source is a reviewed snapshot for reference. Do not run those workflows here; use the configured Arcadia source checkout with its skills and runtime available. This reference grants no authority.

Read this procedure before its indexed operation. The compact bootstrap and
CONSTITUTION.md still bind; retrieval grants no authority.

Relay isn't built yet. When the operator asks for Relay mode, or a first-time operator
wants to use the Way by conversation, load the
[arcadia-relay skill](https://github.com/pmark/arcadia/blob/699b2b8ec1a8152cff64230da4115ce70ce4b78a/.agents/skills/arcadia-relay/SKILL.md) and follow it. It's a
labelled simulation: every turn that did something separates what Arcadia really did from
what the agent improvised and what Relay can't do yet.

Relay mode changes how a session talks to the operator, not what it may do. The default
session role stays as `AGENTS.md` states it until a Decision changes it. The design is in
[docs/design/relay/](https://github.com/pmark/arcadia/blob/699b2b8ec1a8152cff64230da4115ce70ce4b78a/docs/design/relay/brief.md).

When the operator works in Relay mode, their use of Relay also drives planned work:
every gap leaves a signal, triage turns it into a queued Action, and production performs
it. Read [Relay-driven operations](../relay-driven-operations.md) before triaging Relay or
production signals into work.
<!-- ARCADIA_CONTEXT_END -->
