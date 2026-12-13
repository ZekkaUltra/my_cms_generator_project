# CMS Generator

A content management system built with React. It has two parts:

1. **Admin** (`/admin`): the back office where users manage pages, content types and media.
2. **Public site** (`/`, `/:slug`): the website generated from the content.

## Getting started

```bash
npm install
npm run dev
```

Then open http://localhost:5173. The admin is at `/admin`. During development, any name logs you in.

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the tests once |
| `npm run test:watch` | Run the tests on every change |
| `npm run typecheck` | Check TypeScript types only |

## Stack

- **Vite**: dev server and build
- **React 19 + TypeScript**
- **React Router**: routing, with lazy-loaded admin screens
- **TanStack Query**: fetching and caching server data
- **Vitest + Testing Library**: tests

## Folder structure

```
src/
├── app/            # Entry point, global providers, route definitions
├── layouts/        # AdminLayout (sidebar) and PublicLayout (site header)
├── features/       # One folder per business area
│   ├── admin/          # Dashboard
│   ├── auth/           # Login, AuthProvider, RequireAuth (route guard)
│   ├── pages/          # Pages: types, api, hooks, screens
│   ├── content-types/  # (placeholder)
│   ├── entries/        # (placeholder)
│   ├── media/          # (placeholder)
│   └── settings/       # (placeholder)
├── renderer/       # Turns stored JSON blocks into React components
│   ├── blocks/         # One component per block type
│   ├── blockRegistry.ts
│   ├── PageRenderer.tsx
│   └── types.ts
├── shared/         # Reusable code with no business logic
│   ├── lib/            # apiClient (the one place that calls the backend)
│   └── ui/             # Button, NotFound, PlaceholderPage...
├── styles/         # Global CSS
└── test/           # Test setup
```

### Rules

- A feature can import from `shared/` and `renderer/`. `shared/` never imports from a feature.
- Components get data through hooks (`features/*/hooks`). Hooks call `features/*/api.ts`, which calls `shared/lib/apiClient.ts`.
- Use the `@/` alias for imports from `src/`, e.g. `import { Button } from "@/shared/ui/Button"`.

## How pages work

A page is stored as JSON: a list of **blocks**.

```json
{
  "slug": "home",
  "blocks": [
    { "id": "b1", "type": "hero", "props": { "title": "Welcome" } },
    { "id": "b2", "type": "text", "props": { "content": "Hello" } }
  ]
}
```

`PageRenderer` looks up each block's `type` in `blockRegistry` and renders the matching component.

**To add a new block type:**

1. Add its props to `BlockPropsMap` in `src/renderer/types.ts`.
2. Create the component in `src/renderer/blocks/`.
3. Register it in `src/renderer/blockRegistry.ts`. TypeScript shows an error until you do.

## What's temporary

- **Data is mocked:** `src/features/pages/api.ts` returns data from `mockData.ts`. When you have a backend, replace those functions with `apiClient` calls and set `VITE_API_URL` in `.env.local`.
- **Login is fake:** `src/features/auth/AuthProvider.tsx` accepts any name. Replace it with a real backend login.
- **Placeholder screens:** content types, entries, media and settings are not built yet.

## Deployment (Vercel)

`vercel.json` holds the deployment settings, so they don't depend on the Vercel dashboard:

- **Build:** `npm run build`, output in `dist/`, Node 22 (set in `package.json` → `engines`).
- **Rewrites:** every URL serves `index.html`, so links like `/admin` or `/about` work when opened directly or refreshed. React Router then shows the right screen.
