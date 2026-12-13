# ENSP — Company Website + Dashboard

A public company website plus a private dashboard where the team logs in to manage
the website's sections, photos and blog articles.

Since Phase 4 of the Spring Boot plan, this project is **only the front end**: pages,
dashboard screens and forms. All backend work (database, logins, accounts, e-mails,
photo uploads) is done by the **Java Spring Boot API**, in the separate repo `ensp-api`.

```
Browser ──► Next.js (this repo: site + dashboard)
              │  /api/**  (same domain, forwarded by next.config.ts)
              ▼
            Java Spring Boot API (repo ensp-api) ──► PostgreSQL (Neon) + photos (Neon Storage)
              │
              └─► POST /internal/revalidate  (after each save: the website refreshes)
```

| Layer | Tech |
|---|---|
| Framework | **Next.js 16** (App Router, Cache Components, Server Actions, `proxy.ts`), **TypeScript** |
| UI | **shadcn/ui** (Base UI, `base-nova` style) + Tailwind CSS v4 |
| Backend | **Java Spring Boot API** (repo `ensp-api`), called through `src/lib/api/` |
| Validation / forms | Zod + react-hook-form (same rules as the API) |
| Article editor | Tiptap |

## Run it locally

1. Start the Java API (see the `ensp-api` README). It listens on `http://localhost:8080`.
2. Copy `.env.example` to `.env.local` and fill in `API_URL` (and the other values).
3. Install and start:

```bash
npm install
```
```bash
npm run dev
```

The first admin account is created on the API side: `java -jar … --create-admin`
(see "Premier compte admin" in the `ensp-api` README). Everyone else is added from
Dashboard → Users.

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run typecheck` / `npm run lint` | Check types / lint |

## Good to know

- **Cache Components** are on (`cacheComponents: true`). Pages are static by default; data is
  cached with `"use cache"` + `cacheTag()`. Anything that reads cookies or the session must be
  inside `<Suspense>`.
- Public pages read the API with `cacheTag` (`section:{key}`, `posts`, `post:{slug}`). After each
  save, the API calls `POST /internal/revalidate` (`src/app/internal/revalidate/route.ts`) with
  `REVALIDATE_SECRET`, and the matching pages refresh.
- If the API can't be reached, sections fall back to their original content
  (`src/content/site.ts`) and the latest-articles list is empty, for a few minutes.
- The Next.js docs for this exact version are in `node_modules/next/dist/docs/`.
- shadcn components live in `src/components/ui/`; add more with `npx shadcn@latest add <name>`.

## Project structure

```
src/
├── app/
│   ├── (site)/                 public website
│   ├── (auth)/                 login, forgot / reset password
│   ├── (dashboard)/dashboard/  private admin area
│   └── internal/revalidate/    called by the API to refresh cached pages
├── components/
│   ├── ui/                     shadcn components
│   ├── site/                   public site components
│   └── dashboard/              dashboard components
├── content/site.ts             original texts (default content of each section)
├── lib/
│   ├── api/                    API client: server.ts (server code), client.ts (browser), types, errors
│   ├── dal.ts                  getCurrentUser / requireUser / requireAdmin (asks the API)
│   ├── permissions.ts          roles and permissions shown in the dashboard
│   └── validations/            Zod schemas (forms + section registry)
├── server/
│   ├── actions/                Server Actions → API calls
│   └── queries/                data reads → API calls
└── proxy.ts                    fast /dashboard → /login redirect when there's no session cookie
```
