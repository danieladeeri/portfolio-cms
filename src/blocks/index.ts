import type { Block } from 'payload'

import { sectionEditor } from '../editor'

/** Text inside a case-study section: paragraphs, lists, and sub headings. */
export const RichTextBlock: Block = {
  slug: 'richText',
  labels: { singular: 'Text', plural: 'Text' },
  fields: [
    {
      name: 'content',
      type: 'richText',
      required: true,
      editor: sectionEditor,
    },
  ],
}

/**
 * One or more images. "Full" images span the wide column on their own;
 * "Half" images sit two to a row. Every case study uses this same block, so
 * image sizing and corner radius stay identical across projects.
 */
export const GalleryBlock: Block = {
  slug: 'gallery',
  labels: { singular: 'Images', plural: 'Images' },
  fields: [
    {
      name: 'images',
      type: 'array',
      required: true,
      minRows: 1,
      labels: { singular: 'Image', plural: 'Images' },
      admin: { initCollapsed: true },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'image', type: 'upload', relationTo: 'media', required: true, admin: { width: '70%' } },
            {
              name: 'size',
              type: 'select',
              required: true,
              defaultValue: 'full',
              options: [
                { label: 'Full width', value: 'full' },
                { label: 'Half width (two per row)', value: 'half' },
              ],
              admin: { width: '30%' },
            },
          ],
        },
      ],
    },
  ],
}

/** A self-hosted video file that plays silently on loop, like a GIF. */
export const VideoBlock: Block = {
  slug: 'video',
  labels: { singular: 'Video', plural: 'Videos' },
  fields: [
    {
      name: 'video',
      type: 'upload',
      relationTo: 'media',
      required: true,
      filterOptions: { mimeType: { contains: 'video' } },
    },
    {
      name: 'aspectRatio',
      type: 'text',
      defaultValue: '16/9',
      admin: { description: 'Width/height of the video, e.g. 16/9 or 1110/833. Prevents the page jumping while it loads.' },
    },
    { name: 'controls', type: 'checkbox', defaultValue: false, label: 'Show player controls (otherwise it autoplays muted on loop)' },
  ],
}

/** A Vimeo or YouTube video, embedded by its URL. */
export const EmbedBlock: Block = {
  slug: 'embed',
  labels: { singular: 'Vimeo / YouTube embed', plural: 'Embeds' },
  fields: [
    {
      name: 'url',
      type: 'text',
      required: true,
      admin: { description: 'Paste the video page or player URL, e.g. https://vimeo.com/1070759476' },
    },
    { name: 'aspectRatio', type: 'text', defaultValue: '16/9' },
  ],
}

/**
 * A live, animated demo built as a React component on the site (not an image
 * or video). The site looks the component up by its name; a name it doesn't
 * know renders nothing, so a typo can't break the page.
 */
export const InteractiveBlock: Block = {
  slug: 'interactive',
  labels: { singular: 'Interactive demo', plural: 'Interactive demos' },
  fields: [
    {
      name: 'demo',
      type: 'text',
      required: true,
      admin: { description: 'The demo component\'s name on the site, e.g. rostro-editor. Ask the developer for the list.' },
    },
    {
      name: 'caption',
      type: 'text',
      admin: { description: 'Optional line under the demo, e.g. what to try.' },
    },
  ],
}

export const sectionBlocks: Block[] = [RichTextBlock, GalleryBlock, VideoBlock, EmbedBlock, InteractiveBlock]
