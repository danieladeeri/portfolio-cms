import type { CollectionConfig } from 'payload'

import { isLoggedIn } from '../access'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Media file', plural: 'Media' },
  admin: { group: 'Content', useAsTitle: 'filename', defaultColumns: ['filename', 'alt', 'mimeType', 'filesize'] },
  access: {
    read: () => true,
    create: isLoggedIn,
    update: isLoggedIn,
    delete: isLoggedIn,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      admin: {
        description:
          'Describe the image for screen readers and search engines. Leave empty only for purely decorative images.',
      },
    },
  ],
  upload: {
    mimeTypes: ['image/*', 'video/*'],
    // The portfolio resizes images itself, so only originals are stored.
    // No resize/format options here on purpose: any of them makes Payload
    // re-encode every upload, which degrades JPEGs and inflates PNGs.
    disableLocalStorage: Boolean(process.env.S3_BUCKET),
  },
}
