import { HTMLElement, type Node, NodeType, parse } from 'node-html-parser'

/**
 * Converts the small, clean HTML subset used by the seed data into Lexical
 * editor state. Supported: p, h2-h4, ul/ol/li (nested), strong/b, em/i, u, s,
 * code, a, br, blockquote, hr, table, img[data-file], iframe[src].
 */

type LNode = Record<string, unknown>

const FORMAT = { bold: 1, italic: 2, strikethrough: 4, underline: 8, code: 16 } as const

const el = (type: string, children: LNode[], extra: LNode = {}): LNode => ({
  type,
  children,
  direction: children.length ? 'ltr' : null,
  format: '',
  indent: 0,
  version: 1,
  ...extra,
})

const textNode = (text: string, format: number): LNode => ({
  type: 'text',
  text,
  format,
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
})

const decode = (s: string): string =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')

export type MediaResolver = (file: string, alt?: string) => Promise<number | string | null>

const inline = (nodes: Node[], format = 0): LNode[] => {
  const out: LNode[] = []
  for (const n of nodes) {
    if (n.nodeType === NodeType.TEXT_NODE) {
      const text = decode(n.rawText).replace(/\s+/g, ' ')
      if (text) out.push(textNode(text, format))
      continue
    }
    if (!(n instanceof HTMLElement)) continue
    const tag = n.rawTagName?.toLowerCase()
    switch (tag) {
      case 'br':
        out.push({ type: 'linebreak', version: 1 })
        break
      case 'strong':
      case 'b':
        out.push(...inline(n.childNodes, format | FORMAT.bold))
        break
      case 'em':
      case 'i':
        out.push(...inline(n.childNodes, format | FORMAT.italic))
        break
      case 'u':
        out.push(...inline(n.childNodes, format | FORMAT.underline))
        break
      case 's':
        out.push(...inline(n.childNodes, format | FORMAT.strikethrough))
        break
      case 'code':
        out.push(...inline(n.childNodes, format | FORMAT.code))
        break
      case 'a': {
        const url = decode(n.getAttribute('href') || '')
        const children = inline(n.childNodes, format)
        if (!url || !children.length) out.push(...children)
        else
          out.push(
            el('link', children, {
              fields: { linkType: 'custom', url, newTab: /^https?:/.test(url) },
              version: 3,
            }),
          )
        break
      }
      default:
        out.push(...inline(n.childNodes, format))
    }
  }
  return out
}

/** Trim leading/trailing whitespace and stray line breaks from an inline run. */
const tidy = (nodes: LNode[]): LNode[] => {
  const arr = [...nodes]
  const isBlank = (n: LNode) => n.type === 'linebreak' || (n.type === 'text' && !(n.text as string).trim())
  while (arr.length && isBlank(arr[0])) arr.shift()
  while (arr.length && isBlank(arr[arr.length - 1])) arr.pop()
  if (arr.length && arr[0].type === 'text') arr[0] = { ...arr[0], text: (arr[0].text as string).replace(/^\s+/, '') }
  const last = arr[arr.length - 1]
  if (last && last.type === 'text') arr[arr.length - 1] = { ...last, text: (last.text as string).replace(/\s+$/, '') }
  return arr
}

const paragraph = (children: LNode[]): LNode => el('paragraph', children, { textFormat: 0, textStyle: '' })

const list = (node: HTMLElement): LNode => {
  const ordered = node.rawTagName.toLowerCase() === 'ol'
  const items: LNode[] = []
  let value = 1
  for (const li of node.childNodes) {
    if (!(li instanceof HTMLElement) || li.rawTagName?.toLowerCase() !== 'li') continue
    const nested = li.childNodes.filter(
      (c): c is HTMLElement => c instanceof HTMLElement && ['ul', 'ol'].includes(c.rawTagName?.toLowerCase()),
    )
    const own = li.childNodes.filter((c) => !nested.includes(c as HTMLElement))
    const children = tidy(inline(own))
    if (children.length) items.push(el('listitem', children, { value: value++ }))
    for (const sub of nested) items.push(el('listitem', [list(sub)], { value: value++ }))
  }
  return el('list', items, { listType: ordered ? 'number' : 'bullet', tag: ordered ? 'ol' : 'ul', start: 1 })
}

const table = (node: HTMLElement): LNode => {
  const rows: LNode[] = []
  for (const tr of node.querySelectorAll('tr')) {
    const cells: LNode[] = []
    for (const cell of tr.childNodes) {
      if (!(cell instanceof HTMLElement)) continue
      const tag = cell.rawTagName?.toLowerCase()
      if (tag !== 'td' && tag !== 'th') continue
      cells.push(
        el('tablecell', [paragraph(tidy(inline(cell.childNodes)))], {
          backgroundColor: null,
          colSpan: 1,
          rowSpan: 1,
          headerState: tag === 'th' ? 1 : 0,
        }),
      )
    }
    if (cells.length) rows.push(el('tablerow', cells))
  }
  return el('table', rows)
}

export const htmlToLexical = async (html: string, resolveMedia?: MediaResolver): Promise<LNode> => {
  const root = parse(`<div>${html}</div>`).firstChild as HTMLElement
  const children: LNode[] = []
  let loose: Node[] = []
  const flushLoose = () => {
    const kids = tidy(inline(loose))
    if (kids.length) children.push(paragraph(kids))
    loose = []
  }
  const block = async (n: Node): Promise<void> => {
    if (!(n instanceof HTMLElement)) {
      if (n.rawText.trim()) loose.push(n)
      return
    }
    const tag = n.rawTagName?.toLowerCase()
    switch (tag) {
      case 'p': {
        flushLoose()
        // paragraphs may wrap media
        const media = n.querySelectorAll('img, iframe')
        if (media.length) for (const m of media) await block(m)
        const kids = tidy(inline(n.childNodes.filter((c) => !(c instanceof HTMLElement && ['img', 'iframe'].includes(c.rawTagName?.toLowerCase())))))
        if (kids.length) children.push(paragraph(kids))
        break
      }
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6': {
        flushLoose()
        const kids = tidy(inline(n.childNodes))
        const level = tag === 'h1' ? 'h2' : ['h5', 'h6'].includes(tag) ? 'h4' : tag
        if (kids.length) children.push(el('heading', kids, { tag: level }))
        break
      }
      case 'ul':
      case 'ol':
        flushLoose()
        children.push(list(n))
        break
      case 'blockquote':
        flushLoose()
        children.push(el('quote', tidy(inline(n.childNodes))))
        break
      case 'hr':
        flushLoose()
        children.push({ type: 'horizontalrule', version: 1 })
        break
      case 'table':
        flushLoose()
        children.push(table(n))
        break
      case 'figure':
        flushLoose()
        for (const c of n.childNodes) await block(c)
        break
      case 'img': {
        flushLoose()
        const file = n.getAttribute('data-file')
        const id = file && resolveMedia ? await resolveMedia(file, n.getAttribute('alt') || undefined) : null
        if (id != null) children.push({ type: 'upload', relationTo: 'media', value: id, fields: null, format: '', version: 3 })
        break
      }
      case 'iframe': {
        flushLoose()
        const url = (n.getAttribute('src') || '').split('?')[0]
        if (url)
          children.push({
            type: 'block',
            format: '',
            version: 2,
            fields: { blockType: 'embed', blockName: '', url, aspectRatio: '16/9' },
          })
        break
      }
      default:
        loose.push(n)
    }
  }
  for (const n of root.childNodes) await block(n)
  flushLoose()
  return {
    root: { type: 'root', children, direction: 'ltr', format: '', indent: 0, version: 1 },
  }
}
