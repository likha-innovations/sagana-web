# @sagana/landing

Starter landing page for `sagana.likhainnovations.tech` (React 19, Vite 8, Tailwind CSS v4, TypeScript).

## Local development

From the `sagana-web` root:

```bash
pnpm install
pnpm dev:landing
```

Runs at `http://localhost:5175`.

Other scripts:

- `pnpm build:landing` - Type-check and build `dist/`
- `pnpm preview:landing` - Preview the production build locally

## Vercel deployment

Connect the `sagana-web` repository in Vercel with:

- **Framework Preset:** Vite
- **Root Directory:** `apps/landing`
- **Build Command:** `pnpm build` (default)
- **Output Directory:** `dist` (default)
- **Domain:** `sagana.likhainnovations.tech`

`vercel.json` is preconfigured with SPA rewrites to `/index.html`.
