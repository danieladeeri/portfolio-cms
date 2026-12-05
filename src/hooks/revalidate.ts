import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

/**
 * Tells the portfolio site that content changed so it can refresh the affected
 * pages. Failures are logged and never block saving in the CMS.
 */
const notify = async (tags: string[], log: (msg: string) => void): Promise<void> => {
  const url = process.env.PORTFOLIO_URL
  const secret = process.env.REVALIDATE_SECRET
  if (!url || !secret) return
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/api/revalidate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-revalidate-secret': secret },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) log(`Portfolio revalidation returned ${res.status} for tags: ${tags.join(', ')}`)
  } catch (err) {
    log(`Portfolio revalidation failed (${(err as Error).message}) for tags: ${tags.join(', ')}`)
  }
}

export const revalidateAfterChange =
  (tag: string): CollectionAfterChangeHook =>
  async ({ doc, previousDoc, req }) => {
    if (req.context?.skipRevalidate) return doc
    // Saving a draft that was never published changes nothing publicly.
    const wasPublic = !previousDoc?._status || previousDoc._status === 'published'
    const isPublic = !doc?._status || doc._status === 'published'
    if (!wasPublic && !isPublic) return doc
    const tags = [tag]
    if (doc?.slug) tags.push(`${tag}:${doc.slug}`)
    if (previousDoc?.slug && previousDoc.slug !== doc?.slug) tags.push(`${tag}:${previousDoc.slug}`)
    await notify(tags, (m) => req.payload.logger.warn(m))
    return doc
  }

export const revalidateAfterDelete =
  (tag: string): CollectionAfterDeleteHook =>
  async ({ doc, req }) => {
    if (req.context?.skipRevalidate) return doc
    const tags = [tag]
    if (doc?.slug) tags.push(`${tag}:${doc.slug}`)
    await notify(tags, (m) => req.payload.logger.warn(m))
    return doc
  }
