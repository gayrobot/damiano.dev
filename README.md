# damiano.dev

Personal site at damiano.dev, and the harness that lets an agent change it safely.

Built with [Astro](https://astro.build) as a static site. See [`docs/handoff.md`](docs/handoff.md) for the decisions and milestones, and [`docs/design-system.md`](docs/design-system.md) for tokens and components.

## Local development

```sh
npm install
npm run dev      # local dev server
npm run check    # type check
npm test         # section checks (see docs/adding-a-section.md)
npm run build    # static output in dist/
```

## Hosting

The site is a Cloudflare Worker serving the static build (`wrangler.jsonc`).

- **Production only answers on damiano.dev.** `workers_dev` is off, so there's no production `*.workers.dev` address that skips the zone's settings.
- **PR preview URLs are public.** Each same-repo PR uploads a preview version at `pr-<number>-damiano-dev.<subdomain>.workers.dev` (see `.github/workflows/preview.yml`). Anyone with the link can open it, so don't put anything in a PR you wouldn't publish. `preview_urls` is set to `true` on purpose: if it's left out, Cloudflare matches it to `workers_dev` and previews would stop.
