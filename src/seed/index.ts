/**
 * Imports the content migrated from the old Framer site: media, projects,
 * articles, testimonials and education.
 *
 *   pnpm seed
 *
 * To reload only some projects, and leave everything else alone, name them.
 * Their pages on the site are refreshed straight away:
 *
 *   SEED_ONLY=figureflow,savrr pnpm seed
 *
 * To add or reload only some articles, name their slugs. Projects and the
 * home page collections are left alone:
 *
 *   SEED_ARTICLES=my-article-slug pnpm seed
 *
 * Safe to run more than once: media is matched by filename and documents by
 * slug, so a second run updates rather than duplicates.
 *
 * Media files are read from ./seed/media. Anything missing there is downloaded
 * from its original address listed in ./seed/media-sources.json.
 */
import config from '@payload-config'
import fs from 'fs'
import path from 'path'
import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'

import { htmlToLexical } from './html-to-lexical'

const SEED_DIR = path.resolve(process.cwd(), 'seed')
const MEDIA_DIR = path.join(SEED_DIR, 'media')

type GalleryItem = { file: string; size: 'full' | 'half'; alt?: string }
type SeedBlock =
  | { type: 'richText'; html: string }
  | { type: 'gallery'; items: GalleryItem[] }
  | { type: 'video'; file: string }
  | { type: 'embed'; url: string }
  | { type: 'interactive'; demo: string; caption?: string }
type SeedProject = {
  title: string
  slug: string
  tagline: string
  client: string
  category: string
  role: string
  date: string
  websiteUrl: string
  cover: string
  /** Wide artwork for the project page; the cover is used without it. */
  hero?: string
  logo: string | null
  logoBackground: string
  summaryHtml: string
  links: { label: string; url: string }[]
  showcase: GalleryItem[]
  overview: { heading: string; html: string }[]
  sections: { title: string; anchor: string; blocks: SeedBlock[] }[]
  meta: { title: string; description: string }
  /** Card position; lower comes first. Defaults to the project's place in projectFiles × 10. */
  order?: number
  /** Kept in the CMS as a draft, so it stays off the site. */
  hidden?: boolean
}
type SeedArticle = {
  title: string
  slug: string
  publishedAt: string
  excerpt: string
  thumbnail: string
  cover: string | null
  coverAlt: string
  coverVideoUrl: string
  bodyHtml: string
  meta: { title: string; description: string }
}

const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T
const sources = readJson<Record<string, string>>(path.join(SEED_DIR, 'media-sources.json'))
// A full seed skips telling the site about every document; reloading a few
// projects (SEED_ONLY) lets the usual hook refresh their pages straight away.
const ctx = { skipRevalidate: !process.env.SEED_ONLY && !process.env.SEED_ARTICLES }

/** Reads width/height from an MP4's track header so the page can reserve space. */
const mp4AspectRatio = (file: string): string | null => {
  try {
    const buf = fs.readFileSync(file)
    let at = buf.indexOf('tkhd')
    while (at !== -1) {
      const version = buf[at + 4]
      const base = at + 4 + (version === 1 ? 88 : 76)
      const w = buf.readUInt32BE(base) / 65536
      const h = buf.readUInt32BE(base + 4) / 65536
      if (w > 0 && h > 0) return `${Math.round(w)}/${Math.round(h)}`
      at = buf.indexOf('tkhd', at + 4)
    }
  } catch {
    /* fall through */
  }
  return null
}

const ensureLocalFile = async (file: string): Promise<string> => {
  const local = path.join(MEDIA_DIR, file)
  if (fs.existsSync(local) && fs.statSync(local).size > 0) return local
  // Animated covers were converted from GIF to animated WebP (about 70% smaller).
  const gifSource = file.endsWith('.webp') ? sources[file.replace(/\.webp$/, '.gif')] : undefined
  const url = sources[file] ?? gifSource
  if (!url) throw new Error(`No local copy or source URL for media file "${file}"`)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Could not download ${url}: ${res.status}`)
  fs.mkdirSync(MEDIA_DIR, { recursive: true })
  const bytes = Buffer.from(await res.arrayBuffer())
  if (!sources[file] && gifSource) {
    await sharp(bytes, { animated: true, limitInputPixels: false }).webp({ quality: 72, effort: 4 }).toFile(local)
  } else {
    fs.writeFileSync(local, bytes)
  }
  return local
}

/**
 * Animated covers make poor link previews (large, and often shown blank), so
 * each one gets a still 1200×630 JPEG. Animations tend to open on an empty
 * frame, so several frames are sampled and the most detailed one is kept.
 */
const ensurePoster = async (coverFile: string): Promise<string | null> => {
  if (!coverFile.endsWith('.webp')) return null
  const source = await ensureLocalFile(coverFile)
  const meta = await sharp(source, { limitInputPixels: false }).metadata()
  const frames = meta.pages ?? 1
  if (frames < 2) return null
  const poster = coverFile.replace(/\.webp$/, '-social.jpg')
  const target = path.join(MEDIA_DIR, poster)
  if (fs.existsSync(target)) return poster
  const samples = 8
  let best: Buffer | null = null
  for (let i = 1; i <= samples; i++) {
    const page = Math.min(frames - 1, Math.round((i / samples) * (frames - 1)))
    const still = await sharp(source, { page, pages: 1, limitInputPixels: false })
      .resize(1200, 630, { fit: 'cover' })
      .jpeg({ quality: 84 })
      .toBuffer()
    // a busier frame compresses to a larger file
    if (!best || still.length > best.length) best = still
  }
  if (best) fs.writeFileSync(target, best)
  return poster
}

const mediaCache = new Map<string, number | string>()
const makeMedia = (payload: Payload) => async (file: string, alt?: string): Promise<number | string> => {
  const cached = mediaCache.get(file)
  if (cached) return cached
  const existing = await payload.find({ collection: 'media', where: { filename: { equals: file } }, limit: 1, depth: 0 })
  if (existing.docs[0]) {
    if (alt && !existing.docs[0].alt) await payload.update({ collection: 'media', id: existing.docs[0].id, data: { alt } })
    mediaCache.set(file, existing.docs[0].id)
    return existing.docs[0].id
  }
  const filePath = await ensureLocalFile(file)
  // overwriteExistingFiles keeps the filename stable (no "-1" suffix) if a stale copy is on disk
  const doc = await payload.create({ collection: 'media', data: { alt: alt || '' }, filePath, overwriteExistingFiles: true })
  mediaCache.set(file, doc.id)
  return doc.id
}

const upsert = async (
  payload: Payload,
  collection: 'projects' | 'articles',
  slug: string,
  data: Record<string, unknown>,
): Promise<void> => {
  const found = await payload.find({ collection, where: { slug: { equals: slug } }, limit: 1, depth: 0, draft: true })
  if (found.docs[0]) {
    await payload.update({ collection, id: found.docs[0].id, data: data as never, context: ctx })
    payload.logger.info(`updated ${collection}/${slug}`)
  } else {
    await payload.create({ collection, data: data as never, context: ctx })
    payload.logger.info(`created ${collection}/${slug}`)
  }
}

const run = async (): Promise<void> => {
  const payload = await getPayload({ config })
  const media = makeMedia(payload)

  // ---------- projects ----------
  const projectFiles = ['teloa', 'rostro', 'figureflow', 'savrr', 'dtunes', 'petrite', 'betzflip']
  const onlyArticles = process.env.SEED_ARTICLES?.split(',').map((s) => s.trim()).filter(Boolean)
  const only = onlyArticles ? [] : process.env.SEED_ONLY?.split(',').map((s) => s.trim()).filter(Boolean)
  const unknown = only?.filter((name) => !projectFiles.includes(name)) ?? []
  if (unknown.length) throw new Error(`SEED_ONLY names unknown projects: ${unknown.join(', ')}`)
  for (const [index, name] of projectFiles.entries()) {
    if (only && !only.includes(name)) continue
    const p = readJson<SeedProject>(path.join(SEED_DIR, 'projects', `${name}.json`))
    const gallery = (items: GalleryItem[], context: string) =>
      Promise.all(
        // sequential ids keep order stable; uploads themselves run one at a time below
        items.map(async (it, i) => ({ item: it, alt: it.alt || `${p.title} — ${context}${items.length > 1 ? ` (${i + 1})` : ''}` })),
      )
    const toImages = async (items: GalleryItem[], context: string) => {
      const out: { image: number | string; size: 'full' | 'half' }[] = []
      for (const { item, alt } of await gallery(items, context)) out.push({ image: await media(item.file, alt), size: item.size })
      return out
    }
    const sections = []
    for (const s of p.sections) {
      const content: Record<string, unknown>[] = []
      for (const b of s.blocks) {
        if (b.type === 'richText') content.push({ blockType: 'richText', content: await htmlToLexical(b.html) })
        else if (b.type === 'gallery') content.push({ blockType: 'gallery', images: await toImages(b.items, s.title) })
        else if (b.type === 'video') {
          const id = await media(b.file, `${p.title} — ${s.title} video`)
          const ratio = mp4AspectRatio(path.join(MEDIA_DIR, b.file))
          content.push({ blockType: 'video', video: id, aspectRatio: ratio || '16/9', controls: false })
        } else if (b.type === 'embed') content.push({ blockType: 'embed', url: b.url, aspectRatio: '16/9' })
        else if (b.type === 'interactive') content.push({ blockType: 'interactive', demo: b.demo, caption: b.caption })
      }
      if (content.length) sections.push({ title: s.title, anchor: s.anchor, content })
    }
    const overview = []
    for (const o of p.overview) overview.push({ heading: o.heading, body: await htmlToLexical(o.html) })
    const coverId = await media(p.cover, `${p.title} cover`)
    const poster = await ensurePoster(p.cover)
    const socialImageId = poster ? await media(poster, `${p.title} cover`) : coverId
    await upsert(payload, 'projects', p.slug, {
      title: p.title,
      slug: p.slug,
      tagline: p.tagline,
      client: p.client,
      category: p.category,
      role: p.role || undefined,
      date: p.date,
      websiteUrl: p.websiteUrl || undefined,
      cover: coverId,
      hero: p.hero ? await media(p.hero, `${p.title} hero artwork`) : null,
      logo: p.logo ? await media(p.logo, `${p.client} logo`) : null,
      logoBackground: p.logoBackground,
      summary: await htmlToLexical(p.summaryHtml),
      links: p.links,
      showcase: await toImages(p.showcase, 'showcase'),
      overview,
      sections,
      order: p.order ?? (index + 1) * 10,
      featured: true,
      meta: { title: p.meta.title, description: p.meta.description || p.tagline, image: socialImageId },
      _status: p.hidden ? 'draft' : 'published',
    })
  }
  if (only && !onlyArticles) {
    payload.logger.info(`Seed complete: ${only.join(', ')} only.`)
    process.exit(0)
  }

  // ---------- articles ----------
  const articleDir = path.join(SEED_DIR, 'articles')
  const articleFiles = fs.readdirSync(articleDir).filter((f) => f.endsWith('.json'))
  const missing = onlyArticles?.filter((slug) => !articleFiles.includes(`${slug}.json`)) ?? []
  if (missing.length) throw new Error(`SEED_ARTICLES names unknown articles: ${missing.join(', ')}`)
  for (const file of articleFiles) {
    if (onlyArticles && !onlyArticles.includes(file.replace(/\.json$/, ''))) continue
    const a = readJson<SeedArticle>(path.join(articleDir, file))
    const thumbnail = await media(a.thumbnail, `${a.title} thumbnail`)
    const cover = a.cover ? await media(a.cover, a.coverAlt || a.title) : undefined
    await upsert(payload, 'articles', a.slug, {
      title: a.title,
      slug: a.slug,
      publishedAt: a.publishedAt,
      excerpt: a.excerpt,
      thumbnail,
      cover,
      coverVideoUrl: a.coverVideoUrl || undefined,
      body: await htmlToLexical(a.bodyHtml, (f, alt) => media(f, alt || a.title)),
      meta: { title: a.meta.title, description: a.meta.description || a.excerpt, image: cover ?? thumbnail },
      _status: 'published',
    })
  }

  if (onlyArticles) {
    payload.logger.info(`Seed complete: ${mediaCache.size} media files referenced.`)
    process.exit(0)
  }

  // ---------- home page collections ----------
  const site = readJson<{
    testimonials: { name: string; role: string; photo: string; rating: number; quote: string }[]
    education: { title: string; institution: string; year: number }[]
  }>(path.join(SEED_DIR, 'site.json'))
  for (const [i, t] of site.testimonials.entries()) {
    const found = await payload.find({ collection: 'testimonials', where: { name: { equals: t.name } }, limit: 1, depth: 0 })
    const data = { name: t.name, role: t.role, quote: t.quote, rating: t.rating, order: (i + 1) * 10, photo: await media(t.photo, `Portrait of ${t.name}`) }
    if (found.docs[0]) await payload.update({ collection: 'testimonials', id: found.docs[0].id, data: data as never, context: ctx })
    else await payload.create({ collection: 'testimonials', data: data as never, context: ctx })
  }
  for (const [i, e] of site.education.entries()) {
    const found = await payload.find({ collection: 'education', where: { title: { equals: e.title } }, limit: 1, depth: 0 })
    const data = { ...e, order: (i + 1) * 10 }
    if (found.docs[0]) await payload.update({ collection: 'education', id: found.docs[0].id, data, context: ctx })
    else await payload.create({ collection: 'education', data, context: ctx })
  }

  payload.logger.info(`Seed complete: ${mediaCache.size} media files referenced.`)
  process.exit(0)
}

// Top-level await: `payload run` exits as soon as this module finishes loading.
try {
  await run()
} catch (err) {
  console.error(err)
  process.exit(1)
}
