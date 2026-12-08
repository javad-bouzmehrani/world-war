# world-war

A [Cloudflare Workers](https://developers.cloudflare.com/workers/) project in TypeScript, scaffolded with `create-cloudflare`.

The worker currently answers every request with `Hello World!` (`src/index.ts`). Treat it as the starting point of the project: everything below is how it is built, tested and deployed today, not what it will eventually do.

## Requirements

- Node.js LTS and npm
- A Cloudflare account, only for deploying (`npx wrangler login` once)

## Getting started

```bash
npm install
npm run dev
```

The dev server runs on http://localhost:8787/ with hot reload.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local dev server with hot reload (`wrangler dev`) |
| `npm start` | Same as `npm run dev` |
| `npm test` | Run the Vitest suite (`vitest`) |
| `npm run deploy` | Publish the worker to Cloudflare (`wrangler deploy`) |
| `npm run cf-typegen` | Regenerate `worker-configuration.d.ts` after changing bindings (`wrangler types`) |

## Project layout

```
src/index.ts                Worker entry point: default export with a fetch handler
test/index.spec.ts          Vitest tests, run inside the Workers runtime
test/tsconfig.json          TypeScript config for the test folder
vitest.config.mts           Vitest setup with the Cloudflare plugin
wrangler.jsonc              Worker name, entry point, compatibility date, bindings
worker-configuration.d.ts   Generated types for the Env object
tsconfig.json               TypeScript config for src/
```

## Configuration

All Cloudflare settings live in `wrangler.jsonc`:

- `name`: `world-war`, the worker name used on deploy
- `main`: `src/index.ts`
- `compatibility_date`: `2026-12-03`
- `observability.enabled`: Workers Logs is on
- `upload_source_maps`: source maps are uploaded with each deploy

Bindings (KV, D1, R2, environment variables, static assets, service bindings) are commented out in that file as templates. Uncomment what you need, then regenerate types so `env` stays typed:

```bash
npm run cf-typegen
```

Secrets are not stored in `wrangler.jsonc`; set them with `npx wrangler secret put <NAME>`.

## Tests

```bash
npm test
```

`vitest.config.mts` loads `wrangler.jsonc` through `@cloudflare/vitest-plugin`, so tests run inside the real Workers runtime rather than Node. The suite covers the worker twice: by calling `worker.fetch()` directly, and through `SELF.fetch()`, which goes through the whole worker.

## Deploying

```bash
npx wrangler login   # first time only
npm run deploy
```

Wrangler prints the deployed URL (typically `https://world-war.<your-subdomain>.workers.dev`). To watch logs after deploying, run `npx wrangler tail`.
