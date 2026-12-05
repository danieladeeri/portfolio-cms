import type { CollectionConfig } from 'payload'

import { isLoggedIn } from '../access'
import { revalidateAfterChange, revalidateAfterDelete } from '../hooks/revalidate'

export const Education: CollectionConfig = {
  slug: 'education',
  labels: { singular: 'Education / certificate', plural: 'Education & certs' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'institution', 'year'], group: 'Home page' },
  access: { read: () => true, create: isLoggedIn, update: isLoggedIn, delete: isLoggedIn },
  defaultSort: '-year',
  hooks: {
    afterChange: [revalidateAfterChange('education')],
    afterDelete: [revalidateAfterDelete('education')],
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      type: 'row',
      fields: [
        { name: 'institution', type: 'text', required: true, admin: { width: '70%' } },
        { name: 'year', type: 'number', required: true, min: 1990, max: 2100, admin: { width: '30%' } },
      ],
    },
    { name: 'order', type: 'number', defaultValue: 100, admin: { position: 'sidebar', description: 'Order within the same year. Lower numbers appear first.' } },
  ],
}
