# VajraMesh

Product site for **VajraMesh** — the orchestration layer that turns GPUs you
already have into a shared, sovereign AI platform: multi-tenant GPU sharing,
an AI gateway with one OpenAI-compatible API, GPU notebooks, and the control
plane that runs them.

Static multi-page site. No build step, no framework, no dependencies.

## Pages

| Path | File | Hero scene (`data-mode`) |
|---|---|---|
| `/` | `index.html` | `hero` — the stack mandala, top-down |
| `/platform` | `platform/index.html` | `planes` — the rings lifted apart into a stack |
| `/hardware` | `hardware/index.html` | `chip` — close over the card |
| `/how` | `how/index.html` | `flow` — the mandala unrolled into lanes |
| `/contact` | `contact/index.html` | `arrival` — from the tenant gates, looking in |
| (any unknown path) | `404.html` | `lost` — a missing sector |

Also: `sitemap.xml`, `robots.txt`.

## Assets

- `assets/site.css` — design system, dark (default) + light theme (`data-theme` on `<html>`).
- `assets/site.js` — theme toggle, nav, meter, network topology demo, reveals, and a
  Canvas2D dot-field fallback for browsers without WebGL2.
- `assets/mandala.js` — the hero scenes: the stack (GPU · HAMi · Kubernetes · KEDA ·
  CRIU · orchestration · AI gateway · tenants) as a WebGL2 point field. One geometry;
  each page picks a view with the canvas `data-mode`.
- Logos, favicon, Open Graph image.

## Local preview

```sh
python3 -m http.server 8899        # quick preview, http://localhost:8899
npx wrangler dev                   # exact Cloudflare behaviour (404s, slash handling), :8787
```

`?tier=3` on any page forces the full-quality hero scene (headless browsers and
software GL otherwise drop to the lightest tier).

## Deploy

Hosted on **Cloudflare Workers** (static assets, no Worker script), connected to
this repo with Workers Builds. Every push to `main` deploys.

- `wrangler.jsonc` — Worker name `vajramesh` (must match the Worker in the dashboard),
  assets served from the repo root, `404.html` (with a 404 status) for unknown paths,
  `drop-trailing-slash` so `/platform` serves `platform/index.html` directly and
  `/platform/` redirects to `/platform`.
- `.assetsignore` — keeps `.git`, `wrangler.jsonc`, this README etc. out of the
  public upload.
- Dashboard build settings: root directory `/`, build command *(empty)*, deploy
  command `npx wrangler deploy`, production branch `main`.
- Custom domains: `vajramesh.samundrarajbajracharya.com.np` (current canonical) and
  `vajramesh.com`. When `vajramesh.com` becomes the main address, update the
  `canonical` / `og:url` tags and `sitemap.xml`.

## Status

Pre-launch.
