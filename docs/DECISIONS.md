# Decisions

Defaults taken while Ryan was away. Each is built to be easy to reverse.

## For Ryan to review

- **Psychologist runs as a general-purpose subagent, not as `fable`.** `.claude/agents/psychologist.md` names `model: fable`, which HANDOFF rule 12 forbids, and the agent type is not registered in cloud sessions. Every psychologist run uses that file verbatim as the brief, on `sonnet` (research, review) or `opus` (final audits). The "vault copy" step is skipped: there is no `~/vault` in a cloud session.
- **Real first names removed from sample limits.** `demo/index.html:283-287`, `imessage/bridge.py` selftest and `imessage/config.example.json` put budgets, allergies and diets next to the team's real first names. Renamed to the fictional Alex / Blake / Casey (HANDOFF rule 7). The demo's narrative text is otherwise unchanged.

## Needs Ryan

(see below as it fills in)
