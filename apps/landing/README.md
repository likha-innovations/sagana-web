# @sagana/landing

Starter landing page for `sagana.likhainnovations.tech` (React 19, Vite 8, React Router 8, Tailwind CSS v4, TypeScript).

## Routes

| Path | File | Purpose |
| --- | --- | --- |
| `/` | `src/routes/home.tsx` | Home page |
| `/about` | `src/routes/about.tsx` | About page |
| `/features` | `src/routes/features.tsx` | Features page |
| `/contact` | `src/routes/contact.tsx` | Contact page |
| `*` | `src/routes/not-found.tsx` | 404 fallback |

Shared header, navigation, and footer live in `src/layout/site-layout.tsx`.

## Theme & fonts

`src/index.css` mirrors the shared Sagana Tailwind CSS v4 tokens from `packages/ui/src/styles.css` and `sagana-mobile/global.css` (`brand`, `neutral`, `red`, `purple`, `teal`, `green`, `yellow`, telemetry sensor colors, typography scale, and radii). `Spotify Mix` `.woff2` fonts are copied into `public/fonts/` so the app stays standalone on Vercel without depending on `@sagana/shared` or `@sagana/ui`.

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
