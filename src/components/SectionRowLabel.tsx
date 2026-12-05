'use client'

import { useRowLabel } from '@payloadcms/ui'

/** Shows the section title on collapsed rows instead of "Section 01". */
export const SectionRowLabel = () => {
  const { data, rowNumber } = useRowLabel<{ title?: string }>()
  const n = String((rowNumber ?? 0) + 1).padStart(2, '0')
  return <span>{data?.title ? `${n} — ${data.title}` : `Section ${n}`}</span>
}
