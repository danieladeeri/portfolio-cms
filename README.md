# Portfolio CMS

Where the content for danieladeeri.com is managed: projects, articles,
testimonials, education and media. Built with [Payload CMS](https://payloadcms.com) 3
on Next.js, with Postgres for data (Supabase in production) and Supabase Storage for files.

The public site is the separate `portfolio` repository. It reads this app's API
and is told to refresh whenever you publish.

## Run it locally

You need Node 22 or newer, pnpm and Docker.

```bash
pnpm install
```

```bash
cp .env.example .env
```

Fill in `PAYLOAD_SECRET`, `REVALIDATE_SECRET` and `PREVIEW_SECRET` (any long random strings;
the last two must match the portfolio's `.env.local`). Then start the database and the app:

```bash
pnpm db:up
```

```bash
pnpm dev
```

Open http://localhost:3001/admin. The first visit asks you to create your admin account.

| Command | What it does |
| --- | --- |
| `pnpm dev` | Development server on port 3001 |
| `pnpm build` / `pnpm start` | Production build / serve it |
| `pnpm seed` | Import the content migrated from the old Framer site |
| `pnpm generate:types` | Regenerate `src/payload-types.ts` after changing a collection |
| `pnpm migrate:create <name>` | Record a change to a collection as a migration |
| `pnpm prod:migrate` / `pnpm prod:seed` | Create the tables / import the content on the production database |
| `pnpm lint` | ESLint |

## What you manage

| Collection | Notes |
| --- | --- |
| Projects | Case studies. One fixed structure, described below. Drag `Order` to arrange the cards. |
| Articles | Title, excerpt, thumbnail (list icon), optional cover image or cover video, body. |
| Testimonials | The stories in the phone on the home page. |
| Education | The "Education & Certs." rows on the home page. |
| Media | Images and videos. Write alt text when you upload. |

Projects and articles have drafts: **Save draft** keeps changes private,
**Publish** makes them live and refreshes the site within a second or two.
**Preview** opens the draft on the real site layout.

### Every project follows the same structure

1. **Basics**: title, tagline, client, category, optional "My role", date, website, cover, logo.
2. **Summary**: the intro under the title.
3. **Links** (optional): App Store, Google Play, etc.
4. **Showcase** (optional): images right under the intro.
5. **Overview** (optional): short titled blocks such as "The challenge".
6. **Sections**: each has a title and any mix of Text, Images, Video and Vimeo/YouTube blocks.
   The "Project Activities" contents list on the page is built from the section titles automatically.

Inside section text, use Heading 3 for sub-headings and Heading 4 below that.
Images are "Full width" or "Half width" (two per row); sizes and corners are the same on every project.

### Link preview images

Each project and article has its own. In the **SEO** tab, "Link preview image"
is what WhatsApp, LinkedIn, X and iMessage show. Left empty, the entry's own
cover is used. If the cover is animated, upload a still (1200 × 630) there.

## Importing the old content

`pnpm seed` loads everything in `./seed` (5 projects, 12 articles, 3 testimonials,
4 education rows, about 200 media files). It is safe to re-run: existing entries are
updated, not duplicated.

Media files are read from `./seed/media`, which is kept in this repository
(about 200 files, 123 MB) as the backup of everything that was on the old Framer
site. `seed/media-sources.json` records where each file originally came from;
those addresses stop working once the Framer site is taken down, so the copies
here are the ones that count.

## Production setup

The local database has its tables kept in step automatically while you develop.
A hosted database is only ever changed through the migrations in
`src/migrations`, so nothing you run locally can alter it by accident.

### 1. Supabase (database + file storage)

1. Create a Supabase project.
2. **Database**: Connect → Connection string → "Transaction pooler".
   That string, with your database password filled in, is `DATABASE_URL`.
3. **Storage**: create a bucket named `media` and make it **public**.
   Storage → Settings → S3 Connection → enable it and create an access key. That gives
   `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`; `S3_BUCKET=media`.
4. Set `S3_PUBLIC_URL=https://<project-ref>.supabase.co/storage/v1/object/public/media`
   so images load straight from storage.

The free plan accepts files up to 50 MB each. The largest imported file is 19 MB.

### 2. Create the tables and import the content

Copy `.env.example` to `.env.production.local` (git ignores it) and fill in the
production values. The two commands below read that file, so your local `.env`
stays as it is.

```bash
pnpm prod:migrate
```

```bash
pnpm prod:seed
```

The first creates the tables. The second imports the content and uploads the
media to the bucket (about a minute locally, longer over the network).

After any later change to a collection, run `pnpm migrate:create <name>` and
commit the new file in `src/migrations`. It is applied on the next deploy.

### 3. Host the app (Vercel)

1. Import this repository into Vercel. `vercel.json` already sets the build to
   `pnpm migrate && pnpm generate:importmap && pnpm build`,
   so pending migrations are applied on every deploy.
2. Add every variable from `.env.example` under Settings → Environment Variables:
   - `NEXT_PUBLIC_SERVER_URL`: the CMS's own address, e.g. `https://cms.danieladeeri.com`
   - `PORTFOLIO_URL`: the portfolio's address, e.g. `https://danieladeeri.com`
   - `S3_CLIENT_UPLOADS=true`: Vercel refuses requests over about 4.5 MB, so the
     browser sends uploads straight to storage instead of through the app.
3. Deploy, open `/admin` and create your account.

`seed/media` is listed in `.vercelignore`, so the backup is not part of the deployed app.

Any other Node host (Railway, Render, Fly) works too: build with
`pnpm migrate && pnpm build`, start with `pnpm start`, and leave `S3_CLIENT_UPLOADS` unset.

## How it connects to the portfolio

- The portfolio reads `GET /api/<collection>`. Only published entries are public.
- On publish/unpublish/delete, `src/hooks/revalidate.ts` calls the portfolio's
  `/api/revalidate` with `REVALIDATE_SECRET`.
- Drafts are readable only with the `PREVIEW_SECRET` header, which the
  portfolio's preview page sends.

## Where things are

```
src/collections   Projects, Articles, Testimonials, Education, Media, Users
src/blocks        the blocks allowed inside a project section
src/hooks         publish → refresh the portfolio
src/seed          the import script
src/migrations    database changes, applied on deploy
seed/             the migrated content as JSON, plus the original media files
```
