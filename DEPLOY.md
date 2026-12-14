# Putting the site online (test site for the client)

The website and dashboard run on **Vercel**. All backend work is done by the **Java API**
(repo `ensp-api`, cloud test on **Render**), which uses the database and photos on **Neon**.
Vercel publishes the `main` branch from GitHub: every push to `main` updates the site
automatically.

```
Visitor / client ──► Vercel (website + dashboard) ──► Java API on Render ──► Neon Postgres (database)
                                                                       └─► Neon Storage  (photos, bucket "site-media")
```

The API must be online first (its own guide is in the `ensp-api` README).

---

## 1. Create the Vercel project (once)

1. Go to <https://vercel.com> and sign up **with your GitHub account**.
2. **Add New… → Project** → import the repo `SadouMhamed/ensp`.
3. Framework: **Next.js** (detected automatically). Leave the build settings as they are.
4. Before clicking Deploy, open **Environment Variables** and add the list below.
5. Click **Deploy**. After 1–3 minutes you get an address like `https://ensp-xxxx.vercel.app`.

> Plan: the free "Hobby" plan is for personal, non-commercial projects.
> For a client project, Vercel's "Pro" plan is the correct one.

## 2. Environment variables

Copy the values from your local `.env` unless the table says otherwise.
Never put these values in GitHub, in chat or in an email.

| Name | Value |
|---|---|
| `API_URL` | The Java API's address, e.g. `https://ensp-api.onrender.com` (no `/` at the end) |
| `REVALIDATE_SECRET` | The **same** value as `REVALIDATE_SECRET` on Render (make one with `openssl rand -hex 32`) |
| `AWS_ENDPOINT_URL_S3` | Same as on the API (only the storage address, so photos can be shown) |

The old backend variables can be **deleted** from Vercel: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`,
`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`,
`NEXT_PUBLIC_APP_URL`, `SMTP_*`, `EMAIL_FROM`, `SEED_ADMIN_*`. Those settings now live on Render.
Do **not** add `ALLOW_INDEXING` yet (see step 5).

**On Render (the API):** `SITE_URL` must be the site's address, e.g. `https://ensp-xxxx.vercel.app`
(no `/` at the end). You only know it after the first Vercel deploy: deploy once, copy the address,
put it in `SITE_URL` on Render. Changing a variable on Vercel always needs a **Redeploy**.

## 3. Check it works

- Open the address: the home page shows with its photos.
- Open `/login` and sign in with your admin account.
- Dashboard → Media: upload a test photo, then delete it.

Login only works on the address written in `SITE_URL` on Render.
The extra "preview" links Vercel creates for each push won't accept logins: that's expected.

## 3b. Test site before the switch (task 43)

While `main` still runs the old site, the new code (branch `claude/phase4-api-b977b0`) is
tested on its own Vercel **branch address**, without touching the online site:
`https://<project>-git-<branch>-<team>.vercel.app` (shown in Vercel → Deployments → the branch's
deployment → Domains). It stays the same for every push to that branch.

- Vercel → Settings → Environment Variables → environment **Preview**, field **Git branch** =
  `claude/phase4-api-b977b0`: `API_URL`, `REVALIDATE_SECRET`, `AWS_ENDPOINT_URL_S3` (the
  **java-dev** storage, like the API on Render) and `EXTRA_PHOTO_STORAGE_URLS` (the production
  storage address: java-dev's older photos are still there). Branch values win over the
  general Preview values.
- Vercel → Settings → Deployment Protection: preview addresses ask for a Vercel login by default.
  Add the branch address to **Deployment Protection Exceptions** (or turn Vercel Authentication off
  for previews), otherwise the client can't open it and the API can't call `/internal/revalidate`.
- Render: `SITE_URL` = that branch address (no `/` at the end).

## 4. Give the client access

Dashboard → **Users → Add user**: create their account (Admin, or Editor with the
right permissions), then send them the link and their login **separately**
(for example, the link by email and the password by phone).

## 5. Later: the real launch

1. Vercel → Settings → **Domains**: add the client's domain (e.g. `www.ensp.dz`) and
   follow the DNS instructions.
2. On Render, change `SITE_URL` to the real domain.
3. Add `ALLOW_INDEXING` = `true` so Google can list the site.
4. Redeploy.

Until step 3, every page carries a `noindex` tag and `robots.txt` blocks all search
engines, so the test site stays out of search results.

---

## Important: shared data

The data you see depends on which API `API_URL` points to, and which Neon branch that API
uses. If your local API uses the same branch as the online API, anything you change locally
also changes what the client sees. For your own work, point your local API at a separate
Neon branch (e.g. `java-dev`).

Database changes (new tables or columns) are Flyway migrations in the `ensp-api` repo:
the API applies them itself when it starts.
