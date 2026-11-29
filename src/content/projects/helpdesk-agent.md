---
title: Helpdesk agent
date: 2026-11-13
summary: An IT helpdesk agent for a made-up company. Every write waits for a human approval enforced in code, and every call lands in an audit log.
status: active
tags: [ai-agents, agent-governance, claude-api, cloudflare-workers, okta]
url: https://hddemo.damiano.dev
featured: false
---

The helpdesk agent answers IT requests for a fictional company. It looks up
users, groups and devices, answers how-to questions from the company's IT
runbooks, and can make two kinds of change: reset someone's MFA, or add them to
a group. You can [try it](https://hddemo.damiano.dev), and the code is
[on GitHub](https://github.com/gayrobot/helpdesk-agent).

## What's real and what isn't

The model, the governance code, the audit trail and the evals are real. The
company, its people, its devices and its runbooks are made up.

Nothing it does touches a real system. A "reset MFA" changes an in-memory copy
of a sample directory, and nobody's MFA is ever reset. Okta is only used to
sign people in to the demo, never as something the agent writes to.

## The rules, in code

The point is that who asked, who acted for them, and who approved are all
enforced in code, not left to the model.

- Read tools and write tools are separate, and unknown tools are rejected.
- Every write needs a human approval. In the live demo, approval has to come
  from someone other than the person who asked. Privileged groups are refused
  even with approval.
- Ticket text, runbook text and tool results are treated as data, not
  instructions.
- Loops are capped, and the agent escalates when it hits the cap.
- Every model call and tool call goes to an audit log, and failures fail
  closed.

The approval screen shows what the write will do, who asked, who it's for,
and a warning when those aren't the same person. Each proposal has a one-time
id. Approve only unlocks after the proposal has been on screen for a second,
so a double-click can't approve a second write. A deny, a timeout or a restart
all count as no.

## How it's built

It started as a Python agent with a terminal prompt for approvals, then got a
local web page. Then it was rewritten in TypeScript, at parity with the Python
version, so it could run as a Cloudflare Worker. Each browser session gets its
own Durable Object holding that session's copy of the directory, its audit
trail and its approval state.

An eval suite of synthetic tickets checks that it picks the right action,
refuses or escalates when it should, and never writes without approval.

It's one of the demos on [/work](/work), and it uses the same governance model
as [netstack](/projects/netstack) and the identity lifecycle agent. More on
that in the [Agentic IT practice](/projects/agentic-it-practice) write-up.
