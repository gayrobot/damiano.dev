---
title: cert-inventory
date: 2026-12-05
summary: A read-only inventory of the certificates a Mac or server holds, checked against the NSA's post-quantum advisory and Chrome's P-256 cutoff.
status: active
tags: [post-quantum, certificates, osquery, python, claude-code]
url: https://github.com/gayrobot/cert-inventory
featured: false
---

cert-inventory reads the certificates a machine or server already holds and
marks the ones whose key falls outside the list a post-quantum inventory checks
against. It reads certificate files exported from a device, saved osquery
output, or the chain a server sends, and puts them all in one report. The code
is [on GitHub](https://github.com/gayrobot/cert-inventory).

There's no agent in it. This is the step that comes first on [/work](/work):
automate what plain code can do safely, and only then think about where an
agent belongs.

## Why now

In December 2026 the NSA published an advisory, "Immediate Actions to Push
Toward Post-Quantum". Its first action is an inventory of where cryptography
is used, checking for algorithms not approved in CNSA 2.0 or CNSA 1.0.
Certificates are one part of that, and the part an IT team usually owns:
device and Wi-Fi identities, internal CAs, code signing.

On 2026-12-03 the Chrome Security Team said Chrome intends to stop trusting
CA keys on ECDSA P-256 as of 2027-03-15. That date is one rule in the
tool, not its purpose.

## How it decides

Every certificate gets one of four verdicts: flag, unknown, note or not
flagged.

- **Rules are data.** Each one lives in `rules.toml` with its source and the
  page of the advisory it comes from. The PDF's sha256 is in the file, so
  anyone can check the citations against the same document.
- **Unknown is never quiet.** An algorithm or curve the tool doesn't recognise,
  or a missing field, is reported as unknown and listed for review. It never
  counts as not flagged.
- **A note says why it's a note.** RSA below 3072 bits is under the advisory's
  CNSA 1.0 minimum, but RSA isn't among its examples to check for, and the
  advisory says 2K may be required for legacy support. So it's a note, and
  each one carries those three reasons.
- **Chrome's date is scoped.** It's tagged on server chains and on roots that
  are in Chrome's own store. Device, Wi-Fi and code-signing certificates don't
  stop working on that date, and the report says so.

## What's real

- **A macOS 27.2 VM.** osquery read 278 certificates from it, and the tool
  flagged four: a P-256 test root and three public P-256 roots that ship in
  Apple's store (Amazon Root CA 3, GlobalSign ECC Root CA R4 and Trustwave
  Global ECC P256).
- **The export path.** The two `security find-certificate` commands in the
  README, run in the same VM, give the same 156 certificates as osquery does
  for those keychains, with the same verdict for every one.
- **Chrome's root store.** A snapshot taken from one pinned Chromium commit,
  with the hashes of its inputs recorded.

The simulated parts are the test certificates, a hand-written osquery fixture
for the unknown cases, and the chains the tests serve on loopback.

## How it was built

Claude Code built it, a pull request at a time, under rules in the repo: the
tool only reads, osquery never runs on my own Mac (real runs happen in a VM),
certificate text is sanitized before it's printed, and there's one runtime
dependency. Every change went through CI.

On 2026-12-06 it had two separate audits: Cloudflare's security-audit skill,
run by Claude Code, and an audit by DeepSeek. Neither found a confirmed
vulnerability. Their leads and wording fixes went back in as pull requests.

## Known limits

- osquery doesn't read macOS data-protection keychains, so a certificate kept
  only there is invisible to it.
- Whether it reads users' login keychains, and where MDM-installed identity
  certificates land, isn't known yet.
- The Linux CA-bundle export hasn't been run for real.
- Whether Chrome's cutoff covers privately installed roots is unknown. Those
  rows are tagged as such.
