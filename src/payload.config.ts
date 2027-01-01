import { postgresAdapter } from '@payloadcms/db-postgres'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { s3Storage } from '@payloadcms/storage-s3'
import path from 'path'
import { buildConfig, type Field } from 'payload'
import sharpLib from 'sharp'
import { fileURLToPath } from 'url'

import { Articles } from './collections/Articles'
import { Education } from './collections/Education'
import { FinanceEntries, FinanceSubscriptions } from './collections/Finance'
import { Media } from './collections/Media'
import { Projects } from './collections/Projects'
import { Testimonials } from './collections/Testimonials'
import { Users } from './collections/Users'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const portfolioUrl = (process.env.PORTFOLIO_URL || 'http://localhost:3000').replace(/\/$/, '')

// Media goes to S3-compatible storage (Supabase Storage) when configured,
// otherwise to the local ./media folder (development).
/**
 * Long animated covers exceed sharp's default pixel budget, so the limit is
 * lifted for everything Payload opens (uploads are admin-only).
 */
const sharp = Object.assign(
  ((input?: Parameters<typeof sharpLib>[0], options?: Parameters<typeof sharpLib>[1]) =>
    sharpLib(input, { limitInputPixels: false, ...options })) as typeof sharpLib,
  sharpLib,
)

const useS3 = Boolean(process.env.S3_BUCKET)
// Hosts such as Vercel cap a request at about 4.5 MB, which is smaller than many
// covers and videos. With this on, the browser sends files straight to storage.
const clientUploads = process.env.S3_CLIENT_UPLOADS === 'true'

// Only a local development database has schema changes pushed to it automatically.
// A hosted database (Supabase) is changed through migrations and nothing else,
// so pointing a dev server or the seed at it can never alter its tables.
const databaseUrl = process.env.DATABASE_URL || ''
const isLocalDatabase = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(databaseUrl)
const publicMediaUrl = (process.env.S3_PUBLIC_URL || '').replace(/\/$/, '')

export default buildConfig({
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL || undefined,
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' · Portfolio CMS',
      icons: [
        { rel: 'icon', type: 'image/png', url: '/brand/icon-light.png', media: '(prefers-color-scheme: light)' },
        { rel: 'icon', type: 'image/png', url: '/brand/icon-dark.png', media: '(prefers-color-scheme: dark)' },
      ],
    },
    // the look itself is in src/app/(payload)/custom.scss
    components: {
      graphics: { Icon: '/components/brand/Logo#BrandIcon', Logo: '/components/brand/Logo#BrandLogo' },
      actions: ['/components/brand/ThemeSwitch#ThemeSwitch'],
      afterLogin: ['/components/brand/ThemeSwitch#ThemeSwitch'],
      beforeDashboard: ['/components/brand/Welcome#Welcome'],
    },
    livePreview: {
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 390, height: 844 },
        { label: 'Desktop', name: 'desktop', width: 1440, height: 900 },
      ],
    },
  },
  collections: [Projects, Articles, Media, Testimonials, Education, FinanceEntries, FinanceSubscriptions, Users],
  cors: [portfolioUrl],
  csrf: [portfolioUrl],
  editor: lexicalEditor(),
  i18n: { translations: { en: { general: { payloadSettings: 'Settings' } } } },
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: databaseUrl,
    },
    push: isLocalDatabase,
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  sharp,
  plugins: [
    seoPlugin({
      collections: ['projects', 'articles'],
      uploadsCollection: 'media',
      tabbedUI: true,
      generateTitle: ({ doc, collectionSlug }) =>
        collectionSlug === 'articles'
          ? `${doc?.title ?? ''} - Articles by Daniel Adeeri`
          : `${doc?.title ?? ''} - Daniel Adeeri's Portfolio`,
      generateDescription: ({ doc, collectionSlug }) =>
        (collectionSlug === 'articles' ? doc?.excerpt : doc?.tagline) ?? '',
      generateURL: ({ doc, collectionSlug }) => `${portfolioUrl}/${collectionSlug}/${doc?.slug ?? ''}`,
      // Each project and article has its own link-preview image.
      fields: ({ defaultFields }) =>
        defaultFields.map((field): Field => {
          if (field.type !== 'upload' || field.name !== 'image') return field
          return {
            ...field,
            label: 'Link preview image',
            admin: {
              ...field.admin,
              description:
                "Shown when this page is shared (WhatsApp, LinkedIn, X, iMessage…). Best at 1200 × 630. Leave empty to use this entry's own cover. If the cover is animated, upload a still image here.",
            },
          } as Field
        }),
    }),
    // Always registered so the media table has the same columns everywhere;
    // it only takes over file storage when S3_BUCKET is set.
    s3Storage({
      enabled: useS3,
      alwaysInsertFields: true,
      collections: {
        media: publicMediaUrl
          ? {
              // public bucket: link files directly instead of proxying them through the CMS
              disablePayloadAccessControl: true,
              generateFileURL: ({ filename, prefix }) =>
                [publicMediaUrl, prefix, encodeURIComponent(filename)].filter(Boolean).join('/'),
            }
          : true,
      },
      bucket: process.env.S3_BUCKET || '',
      clientUploads,
      config: {
        endpoint: process.env.S3_ENDPOINT,
        region: process.env.S3_REGION || 'us-east-1',
        forcePathStyle: true,
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
        },
      },
    }),
  ],
})
