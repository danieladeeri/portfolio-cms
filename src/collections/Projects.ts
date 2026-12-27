import type { CollectionConfig } from 'payload'

import { isLoggedIn, publishedOrPreview } from '../access'
import { sectionBlocks } from '../blocks'
import { plainEditor } from '../editor'
import { slugField, slugify } from '../fields/slug'
import { revalidateAfterChange, revalidateAfterDelete } from '../hooks/revalidate'
import { previewUrl } from '../preview'

/**
 * Every case study follows the same template, in this order on the page:
 *
 *   badge card (cover, client, category, date, website)
 *   title + summary + links
 *   optional showcase images
 *   optional overview (challenge / solution / model …)
 *   "Project Activities" — built automatically from the section titles
 *   sections (title + text / images / video blocks)
 */
export const Projects: CollectionConfig = {
  slug: 'projects',
  labels: { singular: 'Project', plural: 'Projects' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'client', 'date', 'order', '_status'],
    group: 'Content',
    preview: (doc) => previewUrl('projects', doc?.slug as string | undefined),
    livePreview: {
      url: ({ data }) => previewUrl('projects', data?.slug as string | undefined) ?? '',
    },
  },
  access: {
    read: publishedOrPreview,
    create: isLoggedIn,
    update: isLoggedIn,
    delete: isLoggedIn,
  },
  defaultSort: 'order',
  versions: { drafts: true, maxPerDoc: 20 },
  hooks: {
    afterChange: [revalidateAfterChange('projects')],
    afterDelete: [revalidateAfterDelete('projects')],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Details',
          fields: [
            { name: 'title', type: 'text', required: true },
            {
              name: 'tagline',
              type: 'text',
              required: true,
              admin: { description: 'One line shown under the title on project cards.' },
            },
            {
              type: 'row',
              fields: [
                { name: 'client', type: 'text', required: true, admin: { width: '50%' } },
                {
                  name: 'category',
                  type: 'text',
                  required: true,
                  label: 'Category / Role',
                  admin: { width: '50%', description: 'e.g. Product Design, Web Design, Branding' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'date',
                  type: 'date',
                  required: true,
                  admin: { width: '50%', date: { pickerAppearance: 'dayOnly', displayFormat: 'MMM d, yyyy' } },
                },
                {
                  name: 'websiteUrl',
                  type: 'text',
                  label: 'Website URL',
                  admin: { width: '50%', description: 'Shown as “Visit website”. Leave empty to hide the link.' },
                },
              ],
            },
            {
              name: 'role',
              type: 'text',
              label: 'My role',
              admin: { description: 'Optional, e.g. “Brand Designer & Strategist”. Shown above Project Activities.' },
            },
            {
              name: 'cover',
              type: 'upload',
              relationTo: 'media',
              required: true,
              admin: { description: 'Project card cover, 4:3. Image or GIF. Keep key content in the top 70%: a bar covers the bottom.' },
            },
            {
              name: 'hero',
              type: 'upload',
              relationTo: 'media',
              label: 'Page hero',
              admin: { description: 'Optional wide artwork for the top of the project page, 16:9. The card cover is used when this is empty.' },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'logo',
                  type: 'upload',
                  relationTo: 'media',
                  admin: { width: '50%', description: 'Small round logo on the project card.' },
                },
                {
                  name: 'logoBackground',
                  type: 'text',
                  defaultValue: '#ffffff',
                  admin: { width: '50%', description: 'Circle colour behind the logo (hex).' },
                },
              ],
            },
          ],
        },
        {
          label: 'Intro',
          fields: [
            {
              name: 'summary',
              type: 'richText',
              required: true,
              editor: plainEditor,
              admin: { description: 'The introduction shown under the project title.' },
            },
            {
              name: 'links',
              type: 'array',
              labels: { singular: 'Link', plural: 'Links' },
              admin: { description: 'Optional extra links, e.g. App Store, Google Play, live prototype.' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'label', type: 'text', required: true, admin: { width: '40%' } },
                    { name: 'url', type: 'text', required: true, admin: { width: '60%' } },
                  ],
                },
              ],
            },
            {
              name: 'showcase',
              type: 'array',
              labels: { singular: 'Image', plural: 'Showcase images' },
              admin: { description: 'Optional images shown right after the intro, before the sections.' },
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
            {
              name: 'overview',
              type: 'array',
              labels: { singular: 'Overview item', plural: 'Overview' },
              admin: { description: 'Short framing blocks such as “The challenge”, “The solution”, “The model”.' },
              fields: [
                { name: 'heading', type: 'text', required: true },
                { name: 'body', type: 'richText', required: true, editor: plainEditor },
              ],
            },
          ],
        },
        {
          label: 'Sections',
          fields: [
            {
              name: 'sections',
              type: 'array',
              labels: { singular: 'Section', plural: 'Sections' },
              admin: {
                initCollapsed: true,
                description:
                  'Each section title appears in “Project Activities” and links to its section automatically.',
                components: { RowLabel: '/components/SectionRowLabel#SectionRowLabel' },
              },
              fields: [
                { name: 'title', type: 'text', required: true },
                {
                  name: 'anchor',
                  type: 'text',
                  admin: {
                    description:
                      'Link target (#anchor). Generated from the title when left blank. Changing it breaks links already shared to this section.',
                  },
                  hooks: {
                    beforeValidate: [
                      ({ value, siblingData }) =>
                        typeof value === 'string' && value.trim()
                          ? slugify(value)
                          : typeof siblingData?.title === 'string'
                            ? slugify(siblingData.title)
                            : value,
                    ],
                  },
                },
                { name: 'content', type: 'blocks', blocks: sectionBlocks, required: true, minRows: 1 },
              ],
            },
          ],
        },
      ],
    },
    slugField(),
    {
      name: 'order',
      type: 'number',
      defaultValue: 100,
      admin: { position: 'sidebar', description: 'Lower numbers appear first.' },
    },
    {
      name: 'featured',
      type: 'checkbox',
      defaultValue: true,
      admin: { position: 'sidebar', description: 'Show on the home page.' },
    },
  ],
}
