import type { CollectionConfig } from 'payload'

import { isLoggedIn } from '../access'
import { subscriptionEndpoints } from '../finance/subscriptions'

/**
 * The owner's private finance tracker, shown at finance.danieladeeri.com (the portfolio repo).
 * Nothing here is ever public: every operation, reading included, needs a CMS
 * sign-in. Don't add a preview secret or a public read rule to these.
 */
const access = { read: isLoggedIn, create: isLoggedIn, update: isLoggedIn, delete: isLoggedIn }

const isDate = (value: null | string | undefined) =>
  !value || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))) || 'Use a date like 2027-01-31.'

export const FinanceEntries: CollectionConfig = {
  slug: 'finance-entries',
  labels: { singular: 'Income / expense', plural: 'Income & expenses' },
  admin: { useAsTitle: 'source', defaultColumns: ['source', 'kind', 'amount', 'tag', 'year', 'month'], group: 'Finance (private)' },
  access,
  defaultSort: '-id',
  // a subscription can only be in a month once
  indexes: [{ fields: ['subscription', 'year', 'month'], unique: true }],
  fields: [
    { name: 'kind', type: 'select', required: true, options: ['income', 'expense'] },
    // these four can be left empty and filled in later
    { name: 'source', type: 'text', maxLength: 500 },
    { name: 'amount', type: 'number' },
    { name: 'tag', type: 'text', maxLength: 60 },
    { name: 'date', type: 'text', validate: isDate, admin: { description: 'Like 2027-01-31.' } },
    { name: 'year', type: 'number', required: true, min: 2000, max: 2100, index: true },
    { name: 'month', type: 'number', required: true, min: 1, max: 12 },
    { name: 'subscription', type: 'relationship', relationTo: 'finance-subscriptions', admin: { description: 'Set when a subscription added this row.' } },
    { name: 'notionId', type: 'text', unique: true, admin: { hidden: true } },
  ],
}

export const FinanceSubscriptions: CollectionConfig = {
  slug: 'finance-subscriptions',
  labels: { singular: 'Subscription', plural: 'Subscriptions' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'amount', 'day', 'active'], group: 'Finance (private)' },
  access,
  defaultSort: 'day',
  endpoints: subscriptionEndpoints,
  fields: [
    { name: 'name', type: 'text', required: true, maxLength: 200 },
    { name: 'amount', type: 'number', required: true, min: 0 },
    { name: 'day', type: 'number', required: true, min: 1, max: 31, defaultValue: 1 },
    { name: 'active', type: 'checkbox', defaultValue: true },
    { name: 'addedThrough', type: 'text', admin: { readOnly: true, description: 'The last month this was added to.' } },
  ],
}
