/**
 * Address of the portfolio's draft-preview page for a document. The portfolio
 * checks the shared secret before showing unpublished content.
 */
export const previewUrl = (collection: 'projects' | 'articles', slug?: string): string | null => {
  const base = process.env.PORTFOLIO_URL
  const secret = process.env.PREVIEW_SECRET
  if (!base || !secret || !slug) return null
  return `${base.replace(/\/$/, '')}/preview/${collection}/${slug}?secret=${encodeURIComponent(secret)}`
}
