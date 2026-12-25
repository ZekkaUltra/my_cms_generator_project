# CMS Generator

A website builder built with React and PostgreSQL. Anyone can register and get their own site. It has three parts:

1. **Platform** (`/`, `/register`, `/login`, `/account`, `/forgot-password`): the landing page, sign-up, log in, your account and password reset.
2. **Admin** (`/admin`): your list of sites, then each site's back office (`/admin/<site>`) to manage pages, content types and media.
3. **Public sites** (`/sites/<site>`, `/sites/<site>/<page>`, `/sites/<site>/<content type>`, `/sites/<site>/<content type>/<entry id>`): the websites generated from the content.

## Getting started

You need Node 22 and a PostgreSQL database: a local install, Docker, or a free [Neon](https://neon.tech) database.

```bash
npm install
cp .env.example .env      # then put your DATABASE_URL in .env
npm run db:migrate        # create the tables
npm run db:seed:reset     # add demo content (login: demo@example.com / demo-password)
npm run dev
```

Then open http://localhost:5173 and click **Register** to create an account and a site, or **Log in** with `demo@example.com` / `demo-password` to edit the demo site (`/sites/demo`).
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
├── layouts/        # PlatformLayout (landing, login, register), AdminLayout (sidebar), PublicLayout (site header)
├── features/       # One folder per business area
│   ├── admin/          # Dashboard
│   ├── auth/           # Login, register, account, AuthProvider, route guards, shared validation (authSchemas.ts)
│   ├── platform/       # Landing page
│   ├── sites/          # Site list, create site, current-site hooks
│   ├── pages/          # Pages: types, api, hooks, screens
│   ├── content-types/  # Content types: list, editor, shared validation (contentSchemas.ts)
│   ├── entries/        # Entries: list per content type, editor generated from the fields
│   ├── media/          # (placeholder)
│   └── settings/       # Site name, members and invitations, leave or delete the site
├── renderer/       # Turns stored JSON blocks into React components
│   ├── blocks/         # One component per block type
│   ├── blockRegistry.ts
│   ├── PageRenderer.tsx
│   └── types.ts
├── shared/         # Reusable code with no business logic
│   ├── lib/            # apiClient (the one place that calls the backend), paths (app URLs)
│   └── ui/             # Button, NotFound, PlaceholderPage...
├── styles/         # Global CSS
└── test/           # Test setup

api/                # API endpoints: each file is a URL (Vercel Functions)
├── auth/
│   ├── session.ts           # GET (current user, sites, invitations), POST (log in), DELETE (log out)
│   └── account.ts           # POST (register; ?action= send-verification, verify-email,
│                            # forgot-password, reset-password), PUT (change password)
├── sites/[site]/
│   ├── index.ts             # GET /api/sites/:site (public: name + menu)
│   ├── entries.ts           # GET /api/sites/:site/entries?type= or ?id= (public, published only)
│   └── pages/[slug].ts      # GET /api/sites/:site/pages/:slug (public, published only)
└── admin/sites/
    ├── index.ts             # POST /api/admin/sites (create another site)
    └── [site]/
        ├── index.ts         # PUT (rename the site), DELETE (delete the site)
        ├── members.ts       # GET, POST (invite, ?action=accept), PUT ?user=, DELETE ?user=
        ├── content-types.ts # GET, POST, PUT ?key=, DELETE ?key=
        ├── entries.ts       # GET ?type=, ?id= (&revisions=1, &revision=), POST ?type= (create draft),
        │                    # POST ?id=&action=publish|unpublish, PUT ?id= (save draft), DELETE ?id=
        └── pages/
            ├── index.ts         # GET (list) and POST (create) pages
            └── [slug]/index.ts  # GET (draft, ?revisions=1, ?revision=), PUT (save draft),
                                 # POST (publish, ?action=unpublish), DELETE
server/             # Backend code used by the endpoints
├── pages.ts                 # Page queries: list, create, save draft, publish
├── sites.ts                 # Registration, site creation, the user's sites, public site info
├── content.ts               # Content types and entries: queries and limits
├── members.ts               # Members, invitations, the "at least one admin" rule
├── account.ts               # Change password, email confirmation, password reset
├── emails.ts                # The emails' text
├── emailTokens.ts           # Single-use tokens for emailed links
├── lib/                     # db client, sessions, auth guards, rate limiting, passwords, cookies,
│                            # HTTP helpers, ids, email sending (email.ts), link addresses (appUrl.ts)
├── dev/                     # Vite plugin that serves api/ during `npm run dev`
└── generated/               # Prisma client (generated, not committed)
prisma/
├── schema.prisma            # Database schema
├── migrations/              # SQL migrations (committed)
└── seed.ts                  # Demo data
```

### Rules

- A feature can import from `shared/` and `renderer/`. `shared/` never imports from a feature. `renderer/` only imports from `features/content-types` (types and field rules), for the block that shows entries.
- Components get data through hooks (`features/*/hooks`). Hooks call `features/*/api.ts`, which calls `shared/lib/apiClient.ts`.
- Use the `@/` alias for imports from `src/`, e.g. `import { Button } from "@/shared/ui/Button"`.
- Backend code (`api/`, `server/`) uses relative imports ending in `.js`, e.g. `import { getDb } from "../lib/db.js"`. Vercel runs it as native ES modules, which need full paths. The `@/` alias doesn't work there. This also applies to `src/` files the server imports, such as `src/renderer/blockSchemas.ts`. `server/esmImports.test.ts` checks it.
- Every database query takes a `siteId`, so one site can never read another site's data.
- Read URL parameters with `routeParams(request, "/api/sites/:site/pages/:slug")` (`server/lib/http.ts`). Vercel serves `api/sites/[site]/pages/[slug].ts` for that URL.
- Vercel's Hobby plan allows 12 functions (files in `api/`) per deployment, and there are 12. So a new feature can't add a file freely: serve several things from one file, told apart by HTTP method and query parameters (as `session.ts`, `members.ts` and `entries.ts` do), or merge existing files.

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

| Block | What it shows |
|---|---|
| `hero` | A banner with a title, an optional subtitle and background image |
| `text` | Paragraphs of text |
| `entries` | The latest published entries of a content type, e.g. your articles: choose the type, how many (1 to 50), and an optional heading |

The `entries` block is the only one that loads data: it asks the public API for the entries of the site in the URL, in the editor's preview too. Each entry is summarized: its first text field as a title, then its other fields by type (images, text, and a small list for numbers, dates and yes/no), with long text cut to its beginning. The title and "Read more" link to the entry's own page, `/sites/<site>/<content type>/<entry id>`, which shows it in full. **Show more** loads the next entries while some remain. If the content type is deleted later, the block shows nothing.

**To add a new block type:**

1. Add its props to `BlockPropsMap` in `src/renderer/types.ts`.
2. Create the component in `src/renderer/blocks/`.
3. Register it in `src/renderer/blockRegistry.ts`, with a label and default content.
4. Add its validation rules to `src/renderer/blockSchemas.ts`.
5. Add its edit form to `src/features/pages/editor/blockEditors.tsx`.

TypeScript shows an error until steps 3 to 5 are done.

## Accounts and sites

- **Register** (`/register`): name, email, password (10+ characters), site name and site address. One transaction creates the user, the site (with the user as its **admin**) and a published home page, then logs the user in and opens the site's admin.
- **Log in** (`/login`): goes straight to your site's admin if you have one site, or to the list at `/admin` if you have several. A link to a protected page (e.g. `/admin/demo/pages`) is kept through the login.
- **More sites:** `/admin` lists your sites and has a **New site** form. One person can own at most 10 sites.
- **Site addresses** are 3–30 lowercase letters, numbers and dashes. Some are reserved (`admin`, `api`, `www`, `demo`…). The rules are in `src/features/auth/authSchemas.ts`, shared by the browser and the API.
- **Change your password** at `/account`: it asks for the current one, and logs the account out on every other device. Attempts are limited to 10 per hour.
- **Sign-up is rate-limited:** 10 attempts per hour per IP address (`rate_limit_events` table), counted whether they succeed or not.
- **Trade-off:** sign-up says when an email already has an account, which tells a visitor that the email is registered. That's usual for sign-up forms; the rate limit stops it being used at scale.

## Email

The app sends three emails: **confirm your email address** (at sign-up), **reset your password**, and **you're invited to a site**. They go through [Resend](https://resend.com).

**Setup on Vercel**
1. Create a Resend account and an API key.
2. To email people other than yourself, verify a domain you own in Resend. Without one, Resend only delivers to your own address: other people's sign-ups would never receive their link.
3. In the Vercel project's environment variables, add `RESEND_API_KEY` and `EMAIL_FROM` (e.g. `My CMS <noreply@your-domain.com>`), then redeploy.
4. Optional: `APP_URL` if the links should use a custom domain. By default they use the project's production domain, as given by Vercel. The address never comes from the request, so a forged `Host` header can't redirect a reset link.

**What changes once the key is set**
- **New accounts must confirm their email** before they can publish pages or entries, invite people, or accept an invitation. They can log in and edit drafts right away. A banner in the admin offers to send the email again.
- Accounts created before this feature count as confirmed. Accounts created after it but before you add the key will be asked to confirm once the key is set.
- **Forgot password** works from the login page.
- **Invited people get an email.** The invitation still has to be accepted from "Your sites".

**Without the key**
- On Vercel, nothing is sent and nothing is restricted: every account counts as confirmed, and "forgot password" says email isn't set up.
- In local development, emails are printed in the terminal running `npm run dev`, with working links.

**How the links work**
- Each link holds a random token. Only its SHA-256 hash is stored (`email_tokens`). A link works once; asking for a new one cancels the previous one. Confirmation links last 24 hours, reset links 1 hour.
- The token sits after `#` in the address (`/reset-password#token=…`). Browsers don't send that part to servers, so tokens stay out of access logs, and the page removes it from the address bar.
- Confirming takes a click on a button: mail scanners open links to check them, and would otherwise use up the link.
- **Resetting a password** logs the account out on every device, and also confirms the email address.
- **"Forgot password" answers the same** whether or not an account uses the address.
- **Limits:** 5 confirmation emails per hour per account; reset requests: 10 per hour per IP address and 3 emails per hour per address; 30 link attempts per hour per IP address.

## Members and site settings

A site's **Settings** screen (`/admin/<site>/settings`):

- **Roles:** an *admin* does everything, including members, content types and settings. An *editor* creates, edits and publishes pages and entries. A *viewer* only looks.
- **Invite someone** (admins): by the email of an existing account, with a role. The person gets an email (if email is set up) and sees the invitation under **Your sites** (`/admin`), where they accept or decline it. Until they accept, the invitation gives no access (`site_members.accepted_at` is empty). Accepting requires a confirmed email address, so nobody can take an invitation by registering with someone else's email.
- **Change a role, remove a member, cancel an invitation** (admins).
- **Leave a site** (anyone, for themselves).
- **A site always keeps at least one admin:** the last admin can't leave, be removed or be demoted. Checked in a serializable transaction, so two admins can't demote each other at the same moment.
- **Rename the site** (admins). Its address doesn't change.
- **Delete the site** (admins): removes it with all its pages, entries and members, after typing the site's address to confirm.
- **Limits:** 50 members and invitations per site, 20 invitations per hour per person.
- **Trade-off:** inviting tells an admin whether an email has an account, like sign-up does. The hourly limit keeps it from being used at scale.

## Editing and publishing

In a site's admin, **Pages** lists every page and has a **New page** form (title and URL). The editor for one page has:

- a form per block: edit its fields, move it up or down, or delete it, plus buttons to add blocks;
- a live preview of the unsaved content;
- **Save draft:** stores the draft. Visitors don't see it;
- **Publish:** saves first if needed, then copies the draft into a new `page_revisions` row and makes it the version visitors see. The status shows "changes not live yet" while the draft differs from the published version.
- **Unpublish:** takes the page offline. Visitors get "Page not found" and it leaves the site's menu. The draft and the history are kept, so it can be published again.
- **Delete page:** removes the page and its version history for good, after a confirmation.
- **Version history:** lists the versions that were published (the latest 50), with who published them and which one is live. **Restore** loads a version into the editor as unsaved changes. Nothing is stored and nothing changes for visitors until you save or publish, so the usual validation and conflict checks apply.

Safeguards:

- **One set of validation rules** (`src/renderer/blockSchemas.ts`), applied in the browser for quick feedback and again by the API, which is what actually protects the data.
- **Image URLs** must start with `https://` or `/`, with no quotes, spaces or parentheses, because they end up in CSS. The Hero component re-checks them before rendering.
- **Two people editing the same page:** a save sends the `updatedAt` of the version it started from. If someone saved in between, the API answers `409` and the editor offers to load the latest version, instead of overwriting their work.
- **Leaving with unsaved changes** (a link or closing the tab) asks for confirmation.
- **Roles:** admins and editors can create, save, publish, unpublish and delete. Viewers see the editor and the history read-only, and the API refuses their changes with `403`.
- Some page URLs are reserved (`admin`, `api`, `login`…).

## Content types and entries

A **content type** describes a kind of content: a name, a key (`article`) and a list of fields. An **entry** is one piece of content of that type. Both belong to one site.

- **Field types:** text, long text, number, yes/no, date and image URL (`media`). An image is a URL until file uploads exist. Long text is plain text, not HTML.
- **Content types** (`/admin/<site>/content-types`): only the site's admins can create, change or delete them. A type can only be deleted once it has no entries. Its key can't change.
- **Entries** (`/admin/<site>/entries`): admins and editors create, edit, publish, unpublish and delete them. The form is generated from the type's fields.
- **Draft and live versions, like pages:** editors change the entry's draft; visitors see the last published version. **Save draft** never changes what visitors see. **Publish** copies the draft into a new `entry_revisions` row, which becomes the live version. Required fields are checked when publishing, so an unfinished entry can still be saved as a draft.
- **Unpublish** takes an entry offline and keeps its draft and history. **Version history** lists the published versions (the latest 50); **Restore** loads one into the editor as unsaved changes.
- **How an entry is displayed:** in the content type, each field's **Shown as** says whether it is the entry's *title* (a text field), *cover image* (an image) or *main text* (a long text). The entry's page shows the title, the cover, the main text, then the other fields; lists show the title, the cover and the beginning of the main text. Without a choice, the first text, image and long text fields are used.
- **A page per content type, automatically:** as soon as a type has a published entry, the site gets a page listing its entries at `/sites/<site>/<key>` (e.g. `/sites/demo/article`), linked from the menu. So publishing an entry is enough for visitors to see it. Untick "Give this type a page on the site" in the content type to turn it off (`content_types.listed`). A published page with the same address takes precedence.
- **On your other pages:** add a **List of entries** block to a page to show a type's latest published entries (see "How pages work").
- **Public API:** `GET /api/sites/<site>/entries?type=<key>` lists a type's published entries, and `?id=<id>` returns one. Add `&limit=<n>` for the newest n, `&offset=<n>` to skip the first n, and `&include=fields` to also get the type's name and fields (and, for a list, the `total`). Drafts answer `404`. Anyone can read published entries, like published pages.
- **Changing a type's fields** keeps existing entries. Values of a removed or renamed field are hidden, and dropped the next time the entry is saved.
- **One set of validation rules** (`src/features/content-types/contentSchemas.ts`) for the browser and the API. The API checks every entry against its type's fields and stores only known fields.
- **Two people editing the same entry:** handled like pages, with `updatedAt` and a `409`.
- **Limits:** 50 content types per site, 50 fields per type, 1,000 entries per type.

## Database

Tables (plus `entry_revisions`, the published versions of entries): `users`, `sessions`, `email_tokens`, `login_attempts`, `rate_limit_events`, `sites`, `site_members` (role per site, and whether the invitation was accepted), `pages`, `page_revisions`, `content_types`, `entries` and `media`. See `prisma/schema.prisma` for the details.

- **Flexible content is JSON:** page blocks, content-type field definitions and entry data are `JSONB` columns. Users can invent content shapes without schema changes.
- **Draft vs published:** editors change `pages.blocks`. Publishing copies it into a `page_revisions` row, and `pages.published_revision_id` points to it. The public API only reads published revisions.
- **Files are not in the database:** `media` stores metadata. The files themselves will go to object storage.

## Authentication

- **Login** (`POST /api/auth/session`) checks the password and creates a row in `sessions`. The browser gets a random token in a cookie.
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
2. Redeploy. The build creates that account as admin of the demo site (or of the site named by `SITE_SUBDOMAIN`), unless a user with that email already exists. It never changes an existing account.
3. Log in at `/login`, then delete `ADMIN_PASSWORD` from Vercel.

You don't need this to get started: anyone can now register and get their own site.

## What's temporary

- **Invitations need an existing account:** you can't yet invite someone who hasn't registered.
- **A new site's home page is public right away,** before the email is confirmed. Its content is a fixed welcome text with the site's name.
- **You can't change your name or email, or delete your account.**
- **Sites live under `/sites/<site>`:** later a site could get its own subdomain (`<site>.yourcms.com`) or custom domain; the `subdomain` and `custom_domain` columns are ready for it.
- **Old versions are never pruned:** every publish adds a row to `page_revisions`. The history shows the latest 50.
- **A deleted page can't be recovered,** and old versions can't be previewed side by side: restoring one into the editor is the way to look at it.
- **Entry pages use the entry's id in their address,** not a readable name, and entries can't be searched or filtered.
- **No references between entries**, and no rich text formatting.
- **Placeholder screen:** media is not built yet.

## Deployment (Vercel)

`vercel.json` holds the deployment settings, so they don't depend on the Vercel dashboard:

- **Build:** `npm run build`, output in `dist/`, Node 22 (set in `package.json` → `engines`).
- **Rewrites:** every URL except `/api/...` serves `index.html`, so links like `/admin` or `/sites/demo/about` work when opened directly or refreshed. React Router then shows the right screen.
- **API:** files in `api/` become Vercel Functions automatically.

### Database on Vercel

The project uses a Neon database connected through **Vercel → Storage**, which sets `DATABASE_URL` (and `DATABASE_URL_UNPOOLED`).

Every Vercel build runs `npm run vercel-build`, which:
1. applies new migrations (`prisma migrate deploy`), so adding a migration needs no manual step;
2. adds the demo site **only if the database has no site yet** (`prisma db seed`). It never changes existing content;
3. builds the site (`npm run build`).

If the build fails at step 1, check that `DATABASE_URL` exists in the Vercel project's environment variables.
