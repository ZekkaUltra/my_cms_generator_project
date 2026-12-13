# CMS Generator

A content management system built with React and PostgreSQL. It has two parts:

1. **Admin** (`/admin`): the back office where users manage pages, content types and media.
2. **Public site** (`/`, `/:slug`): the website generated from the content.

## Getting started

You need Node 22 and a PostgreSQL database: a local install, Docker, or a free [Neon](https://neon.tech) database.

```bash
npm install
cp .env.example .env      # then put your DATABASE_URL in .env
npm run db:migrate        # create the tables
npm run db:seed:reset     # add demo content (login: demo@example.com / demo-password)
npm run dev
```

Then open http://localhost:5173. The admin is at `/admin`: log in with `demo@example.com` / `demo-password`.
`npm run dev` serves both the frontend and the API (`/api/...`).

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the tests once |
| `npm run test:watch` | Run the tests on every change |
| `npm run typecheck` | Check TypeScript types only |
| `npm run db:migrate -- --name <name>` | After editing `prisma/schema.prisma`: create and apply a migration |
| `npm run db:deploy` | Apply existing migrations (production) |
| `npm run db:seed` | Add the demo site if the database has no site yet |
| `npm run db:seed:reset` | Delete and recreate the "demo" site (local only) |
| `npm run db:studio` | Browse the database in your browser |

## Stack

- **Vite**: dev server and build
- **React 19 + TypeScript**
- **React Router**: routing, with lazy-loaded admin screens
- **TanStack Query**: fetching and caching server data
- **Vitest + Testing Library**: tests
- **PostgreSQL + Prisma**: database and typed queries
- **Vercel Functions**: the API, one file per endpoint in `api/`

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

api/                # API endpoints: each file is a URL (Vercel Functions)
├── auth/
│   ├── login.ts             # POST /api/auth/login  { email, password }
│   ├── logout.ts            # POST /api/auth/logout
│   └── me.ts                # GET  /api/auth/me (current user + role, or null)
├── pages/[slug].ts          # GET /api/pages/:slug (public, published only)
└── admin/pages/
    ├── index.ts             # GET /api/admin/pages
    └── [slug].ts            # GET /api/admin/pages/:slug (draft)
server/             # Backend code used by the endpoints
├── pages.ts                 # Page queries
├── lib/                     # db client, sessions, auth guards, rate limiting, passwords, cookies, HTTP helpers
├── dev/                     # Vite plugin that serves api/ during `npm run dev`
└── generated/               # Prisma client (generated, not committed)
prisma/
├── schema.prisma            # Database schema
├── migrations/              # SQL migrations (committed)
└── seed.ts                  # Demo data
```

### Rules

- A feature can import from `shared/` and `renderer/`. `shared/` never imports from a feature.
- Components get data through hooks (`features/*/hooks`). Hooks call `features/*/api.ts`, which calls `shared/lib/apiClient.ts`.
- Use the `@/` alias for imports from `src/`, e.g. `import { Button } from "@/shared/ui/Button"`.
- Backend code (`api/`, `server/`) uses relative imports ending in `.js`, e.g. `import { getDb } from "../lib/db.js"`. Vercel runs it as native ES modules, which need full paths. The `@/` alias doesn't work there.
- Every database query takes a `siteId`, so one site can never read another site's data.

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

## Database

Tables: `users`, `sessions`, `login_attempts`, `sites`, `site_members` (role per site), `pages`, `page_revisions`, `content_types`, `entries` and `media`. See `prisma/schema.prisma` for the details.

- **Flexible content is JSON:** page blocks, content-type field definitions and entry data are `JSONB` columns. Users can invent content shapes without schema changes.
- **Draft vs published:** editors change `pages.blocks`. Publishing copies it into a `page_revisions` row, and `pages.published_revision_id` points to it. The public API only reads published revisions.
- **Files are not in the database:** `media` stores metadata. The files themselves will go to object storage.

## Authentication

- **Login** (`POST /api/auth/login`) checks the password and creates a row in `sessions`. The browser gets a random token in a cookie.
- **The cookie** is `HttpOnly` (page JavaScript can't read it), `SameSite=Lax` and `Secure` over HTTPS, where it's also named with the `__Host-` prefix. It lasts 30 days.
- **Only a SHA-256 hash of the token** is stored, so a database leak doesn't give working sessions. Passwords are hashed with scrypt.
- **Logout** deletes the session row, so the cookie stops working right away.
- **Requests that change data** also check the `Origin` header (CSRF protection).
- **Failed logins are rate-limited** (`server/lib/rateLimit.ts`), using the `login_attempts` table. Limits, all as sliding windows:
  - 5 failures per 15 minutes for one email from one IP address;
  - 30 failures per 15 minutes from one IP address, whatever the email;
  - 100 failures per hour for one email, from any IP address. This is set high so nobody can easily lock a real user out.

  A blocked request gets `429` with a `Retry-After` header, before the password is checked. A successful login resets that email and IP's counter. Attempts are deleted after 24 hours. The client IP comes from Vercel's `x-real-ip` / `x-forwarded-for` headers, which Vercel sets itself. If you host elsewhere, make sure the proxy overwrites them.
- **Roles are per site.** Endpoints call `requireSiteRole(request, site.id, roles)`: 401 if not logged in, 403 if the role isn't allowed. Use `ALL_ROLES` for reading and `EDITOR_ROLES` (admin, editor) for writing.

### Creating the first admin on Vercel

1. In the Vercel project's environment variables, add `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12+ characters), and optionally `ADMIN_NAME`.
2. Redeploy. The build creates that account as admin of the site, unless a user with that email already exists. It never changes an existing account.
3. Log in at `/admin`, then delete `ADMIN_PASSWORD` from Vercel.

## What's temporary

- **No account management screens:** users and roles are created with the seed or directly in the database (`npm run db:studio`).
- **One site:** the API serves the site named by `SITE_SUBDOMAIN` (default `demo`). Later it should pick the site from the domain name.
- **Read-only API:** pages can be listed and viewed, not yet created, edited or published.
- **Placeholder screens:** content types, entries, media and settings are not built yet.

## Deployment (Vercel)

`vercel.json` holds the deployment settings, so they don't depend on the Vercel dashboard:

- **Build:** `npm run build`, output in `dist/`, Node 22 (set in `package.json` → `engines`).
- **Rewrites:** every URL except `/api/...` serves `index.html`, so links like `/admin` or `/about` work when opened directly or refreshed. React Router then shows the right screen.
- **API:** files in `api/` become Vercel Functions automatically.

### Database on Vercel

The project uses a Neon database connected through **Vercel → Storage**, which sets `DATABASE_URL` (and `DATABASE_URL_UNPOOLED`).

Every Vercel build runs `npm run vercel-build`, which:
1. applies new migrations (`prisma migrate deploy`), so adding a migration needs no manual step;
2. adds the demo site **only if the database has no site yet** (`prisma db seed`). It never changes existing content;
3. builds the site (`npm run build`).

If the build fails at step 1, check that `DATABASE_URL` exists in the Vercel project's environment variables.
