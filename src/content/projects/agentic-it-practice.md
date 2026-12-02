---
title: Agentic IT practice
date: 2026-11-29
summary: Putting AI agents to work in IT where they belong, under one governance model. The method and the demos are on /work.
status: active
tags: [ai-agents, agent-governance, claude-code, it-operations]
featured: false
---

Since August 2026 I've been building governed AI agents for IT.
[/work](/work) is where that reads as a business: what I know, how an
engagement works, and the demos. This page is the build story.

## Three workstreams at once

- **Brand.** This site and the /work page: one place to send people from my
  resume, LinkedIn and interviews.
- **Demos.** Agents built to show the governance working. The
  [helpdesk agent](/projects/helpdesk-agent) is live, the identity lifecycle
  agent has replays at [lifecycle.damiano.dev](https://lifecycle.damiano.dev),
  and [netstack](/projects/netstack) runs my real home network.
- **Test lab.** lab.damiano.dev is where I start live runs, with the real
  model and a real Okta org. It's private. /work is the one list of demos,
  and each demo's own site explains only itself.

## One governance model, used three times

The method on /work is the same in every demo: tier actions by how reversible
they are, ask before anything above the tier the owner allows, keep a record
of who did what, and let plain code do what it safely can. Each demo puts a
different part of it under pressure:

- **netstack** reads freely, asks before every write, and takes a fresh backup
  before anything risky. It's the only one on real infrastructure, and it's a
  home network.
- **The helpdesk agent** enforces in code who asked, who acted for them, and
  who approved, and approval needs a different person. It acts on no real
  system.
- **The identity lifecycle agent** starts from an Okta leaver event. Plain
  code does what it safely can, and the agent chases the exceptions in systems
  other departments own. Its replays run hand-written transcripts through the
  real tool gate and rules, against mock systems in simulated time. No model
  runs in them.

## Built with Claude Code, under gates

Claude Code does the building in all of it. The gates are checks that have to
pass and changes I approve, so an agent can propose but I decide what ships.
This site works the same way: every change is a pull request, and I review
and merge it.
