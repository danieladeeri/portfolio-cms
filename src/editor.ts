import {
  BlocksFeature,
  EXPERIMENTAL_TableFeature,
  FixedToolbarFeature,
  HeadingFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import type { Block } from 'payload'

/**
 * Editors are deliberately limited so every project and every article ends up
 * with the same structure:
 *  - case-study sections: the section title is its own field, so text inside a
 *    section only offers H3 and H4;
 *  - short intro fields: no headings at all;
 *  - article bodies: H2 / H3 / H4, plus tables, images and video embeds.
 */

const ArticleEmbed: Block = {
  slug: 'embed',
  labels: { singular: 'Vimeo / YouTube embed', plural: 'Embeds' },
  fields: [
    { name: 'url', type: 'text', required: true },
    { name: 'aspectRatio', type: 'text', defaultValue: '16/9' },
  ],
}

export const sectionEditor = lexicalEditor({
  features: ({ defaultFeatures }) => [
    ...defaultFeatures.filter((f) => !['heading', 'upload', 'relationship'].includes(f.key)),
    HeadingFeature({ enabledHeadingSizes: ['h3', 'h4'] }),
    FixedToolbarFeature(),
  ],
})

export const plainEditor = lexicalEditor({
  features: ({ defaultFeatures }) => [
    ...defaultFeatures.filter(
      (f) => !['heading', 'upload', 'relationship', 'blockquote', 'horizontalRule', 'checklist'].includes(f.key),
    ),
    FixedToolbarFeature(),
  ],
})

export const articleEditor = lexicalEditor({
  features: ({ defaultFeatures }) => [
    ...defaultFeatures.filter((f) => !['heading', 'relationship'].includes(f.key)),
    HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
    EXPERIMENTAL_TableFeature(),
    BlocksFeature({ blocks: [ArticleEmbed] }),
    FixedToolbarFeature(),
  ],
})
