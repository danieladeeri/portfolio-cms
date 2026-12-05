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
| `pnpm migrate:create` / `pnpm migrate` | Create / apply database migrations (production) |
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

Media files are read from `./seed/media`. That folder is not in git (123 MB).
Anything missing is downloaded from its original Framer address listed in
`seed/media-sources.json`, **which stops working once the Framer site is taken
down**. Keep a copy of `seed/media`, or run the production import before cancelling Framer.

## Production setup

### 1. Supabase (database + file storage)

1. Create a Supabase project.
2. **Database**: Project Settings → Database → Connection string → "Session pooler".
   That string is `DATABASE_URL`.
3. **Storage**: create a bucket named `media` and make it **public**.
   Storage → S3 Connection → enable it and create an access key. That gives
   `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`; `S3_BUCKET=media`.
4. Set `S3_PUBLIC_URL=https://<project-ref>.supabase.co/storage/v1/object/public/media`
   so images load straight from storage.

### 2. Create the tables and import the content

With the production values in your local `.env`:

```bash
pnpm migrate:create initial
```

```bash
pnpm migrate
```

```bash
pnpm seed
```

Commit the generated `src/migrations` folder. After any later change to a
collection, run `pnpm migrate:create <name>` again and commit it; `pnpm migrate`
applies it.

### 3. Host the app

Any Node host works (Vercel, Railway, Render, Fly). Set every variable from
`.env.example`, with `NEXT_PUBLIC_SERVER_URL` set to the CMS's own address
(for example `https://cms.danieladeeri.com`) and `PORTFOLIO_URL` set to the
portfolio's address. Build with `pnpm build`, start with `pnpm start`.
Then open `/admin` and create your account.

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
seed/             the migrated content as JSON (media files are kept out of git)
```
