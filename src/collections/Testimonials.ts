import type { CollectionConfig } from 'payload'

import { isLoggedIn, visibleOrEditor } from '../access'
import { revalidateAfterChange, revalidateAfterDelete } from '../hooks/revalidate'

export const Testimonials: CollectionConfig = {
  slug: 'testimonials',
  labels: { singular: 'Testimonial', plural: 'Testimonials' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'role', 'order', 'hideOnSite'], group: 'Home page' },
  access: { read: visibleOrEditor, create: isLoggedIn, update: isLoggedIn, delete: isLoggedIn },
  defaultSort: 'order',
  hooks: {
    afterChange: [revalidateAfterChange('testimonials')],
    afterDelete: [revalidateAfterDelete('testimonials')],
  },
  fields: [
    { name: 'quote', type: 'textarea', required: true },
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', required: true, admin: { width: '50%' } },
        { name: 'role', type: 'text', required: true, admin: { width: '50%', description: 'e.g. Founder/CEO at bem' } },
      ],
    },
    {
      name: 'photo',
      type: 'upload',
      relationTo: 'media',
      required: true,
      admin: { description: 'Portrait shown behind the quote (tall images work best).' },
    },
    { name: 'rating', type: 'number', min: 1, max: 5, defaultValue: 5, required: true },
    { name: 'order', type: 'number', defaultValue: 100, admin: { position: 'sidebar', description: 'Lower numbers appear first.' } },
    {
      name: 'hideOnSite',
      label: 'Hide on the site',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Takes this review off the website but keeps it here. Untick to show it again.',
      },
    },
  ],
}
