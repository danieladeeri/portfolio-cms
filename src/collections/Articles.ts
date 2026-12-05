import type { CollectionConfig } from 'payload'

import { isLoggedIn, publishedOrPreview } from '../access'
import { articleEditor } from '../editor'
import { slugField } from '../fields/slug'
import { revalidateAfterChange, revalidateAfterDelete } from '../hooks/revalidate'
import { previewUrl } from '../preview'

/**
 * Every article follows the same template, in this order on the page:
 *
 *   title · author · date
 *   excerpt (the large lead paragraph)
 *   cover image or cover video
 *   body
 */
export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: { singular: 'Article', plural: 'Articles' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'publishedAt', '_status'],
    group: 'Content',
    preview: (doc) => previewUrl('articles', doc?.slug as string | undefined),
    livePreview: {
      url: ({ data }) => previewUrl('articles', data?.slug as string | undefined) ?? '',
    },
  },
  access: {
    read: publishedOrPreview,
    create: isLoggedIn,
    update: isLoggedIn,
    delete: isLoggedIn,
  },
  defaultSort: '-publishedAt',
  versions: { drafts: true, maxPerDoc: 20 },
  hooks: {
    afterChange: [revalidateAfterChange('articles')],
    afterDelete: [revalidateAfterDelete('articles')],
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'excerpt',
      type: 'textarea',
      required: true,
      admin: {
        description:
          'The lead paragraph shown in large type under the title. Also used as the search and social description unless the SEO tab overrides it.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'thumbnail',
          type: 'upload',
          relationTo: 'media',
          required: true,
          admin: { width: '50%', description: 'Small round image in article lists (square works best).' },
        },
        {
          name: 'cover',
          type: 'upload',
          relationTo: 'media',
          admin: { width: '50%', description: 'Large image under the excerpt. Also used for social sharing.' },
        },
      ],
    },
    {
      name: 'coverVideoUrl',
      type: 'text',
      label: 'Cover video URL',
      admin: { description: 'Optional Vimeo / YouTube URL shown instead of the cover image.' },
    },
    { name: 'body', type: 'richText', required: true, editor: articleEditor },
    slugField(),
    {
      name: 'publishedAt',
      type: 'date',
      required: true,
      defaultValue: () => new Date().toISOString(),
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'MMM d, yyyy' },
        description: 'Shown on the article and used for ordering.',
      },
    },
  ],
}
