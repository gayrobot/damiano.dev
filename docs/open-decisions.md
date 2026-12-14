# Open decisions

Two decisions from the handoff, both now decided by Skylar. Each keeps its reasoning and setup steps.

## 1. Agent identity: GitHub App or fine-grained PAT

**Decided (Skylar): GitHub App** (App ID 5545163), installed on `gayrobot/damiano.dev` only.

| | GitHub App | Fine-grained PAT |
|---|---|---|
| Scope | Per-repo install, permissions chosen explicitly | Per-repo, but tied to Skylar's account |
| Token life | Short-lived (1 hour), minted on demand | Up to a year; a leaked one works until revoked |
| Audit trail | PRs and commits show as the app (a bot identity) | PRs show as Skylar, so agent work looks like human work |
| Setup | More steps (create app, install, store key) | Two minutes |
| Rotation | Nothing to rotate except the app's private key | Manual, easy to forget |

Permissions either way: contents write and pull requests write on the one repo, no admin, and branch protection keeps `main` closed (the agent can't push to it).

**Default until decided:** Claude Code sessions open PRs from Skylar's own machine under Skylar's login. That is fine at Level 0 but it blurs who did what, which is the reason to move to an app before the agent acts on its own.

### Setup (about ten minutes, once)

1. GitHub → your profile picture → **Settings** → **Developer settings** (bottom of the left menu) → **GitHub Apps** → **New GitHub App**.
2. **GitHub App name:** `damiano-dev-agent` (add digits if taken). **Homepage URL:** `https://github.com/gayrobot/damiano.dev`.
3. **Webhook:** untick *Active*.
4. **Repository permissions:** *Contents: Read and write*, *Pull requests: Read and write*. Leave everything else as *No access* (Metadata read-only is added automatically). No organization or account permissions.
5. **Where can this app be installed?** *Only on this account*. Click **Create GitHub App**.
6. On the app's page, note the **App ID**. Scroll to **Private keys** → **Generate a private key**. A `.pem` file downloads. Save it in your password manager and delete the download. Treat it like a password; never put it in the repo or in chat.
7. Left menu → **Install App** → **Install** next to `gayrobot` → **Only select repositories** → `damiano.dev` → **Install**.

Branch protection on `main` still applies: the app can open branches and PRs but can't push to `main`, and you still merge.

Later, when something in CI should act as the agent (including swapping the PAT in `docs/drafts-flow.md`), add the App ID and the key as environment secrets and mint a token with `actions/create-github-app-token`.

## 2. Agent-in-CI

Running Claude inside GitHub Actions is billed per token through the Anthropic API, separate from the subscription. It authenticates with Workload Identity Federation (the job's GitHub OIDC token), not a stored `sk-ant` key.

**Decided (Skylar): one scheduled job, the weekly link fix** (`.github/workflows/link-fix.yml`). The link check fails often enough (3 of its last 20 runs) to meet the proposal policy's "recurs" bar. Everything else stays as before: Claude Code sessions open PRs, and the other CI checks don't call a model.

How it works: on Mondays the `find` job builds the site and runs the link check. With no dead external links it stops there and never calls Claude. For each dead one (404/410, at most five a run), `scripts/fix-links.mjs` asks Claude (web search and fetch only) where the content lives now. The script checks the answer is a different https URL that answers 200, then edits it in `src/`. The `open-pr` job opens a PR as the agent App. Links Claude can't place are listed in the PR and the run summary for Skylar to decide. Nothing is removed automatically.

Credentials, one per job:
- `find` signs in to Claude with Workload Identity Federation. It has no environment, so its GitHub OIDC subject is `repo:gayrobot@59370426/damiano.dev@1438583583:ref:refs/heads/main` (this repo uses GitHub's immutable subject format, which adds the owner and repo IDs). There is no Anthropic API key or secret.
- `open-pr` holds the App's private key in the `agent` environment and never calls Claude.

### Setup (once, by Skylar)

Claude Console, under API keys, not Settings: open `https://platform.claude.com/keys/workload-identity` (needs the admin role) → **Connect workload** → **GitHub Actions**:
1. **Issuer:** `https://token.actions.githubusercontent.com`.
2. **Service account:** a new one, e.g. `damiano-dev-link-fix`, in one workspace. Set a monthly spend cap on that workspace.
3. **Federation rule:** Subject pattern exactly `repo:gayrobot@59370426/damiano.dev@1438583583:ref:refs/heads/main`, with no `*`. Claim conditions `repository` `gayrobot/damiano.dev`, `repository_owner` `gayrobot`, `repository_owner_id` `59370426`, `ref` `refs/heads/main`. Workspace Default. The subject pattern field takes a literal subject, not a CEL expression. No event condition is needed: pull request runs get a subject ending in `:pull_request`, so they never match. If a sign-in fails, the Console's Authentication events tab gives the reason (`match_subject_prefix` means the subject is wrong).
4. Note the rule ID (`fdrl_...`) and the organization ID.

GitHub → the repo → **Settings**:
5. **Secrets and variables → Actions → Variables:** add `ANTHROPIC_FEDERATION_RULE_ID` and `ANTHROPIC_ORGANIZATION_ID`. The workflow stays off until the rule ID variable exists.
6. **Environments → New environment** `agent`. Deployment branches: `main` only. Add secret `AGENT_APP_PRIVATE_KEY` (the App's `.pem`) and variable `AGENT_APP_ID` = `5545163`.
7. **Actions → Link fix → Run workflow** on `main` with **Only test the Claude sign-in** ticked. It signs in and looks up the model (no tokens used, nothing edited). A normal run only calls Claude when a link is dead.
