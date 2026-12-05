import type { Access } from 'payload'

export const isLoggedIn: Access = ({ req }) => Boolean(req.user)

/**
 * Public visitors (and the portfolio site) only ever see published documents.
 * Logged-in editors, and the portfolio's preview route (which sends the shared
 * preview secret), can also read drafts.
 */
export const publishedOrPreview: Access = ({ req }) => {
  if (req.user) return true
  const secret = process.env.PREVIEW_SECRET
  if (secret && req.headers.get('x-preview-secret') === secret) return true
  return { _status: { equals: 'published' } }
}

/** Public visitors only see entries that aren't marked "Hide on the site"; editors see everything. */
export const visibleOrEditor: Access = ({ req }) => {
  if (req.user) return true
  return { hideOnSite: { not_equals: true } }
}
