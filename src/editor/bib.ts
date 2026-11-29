export interface BibField {
	id: string
	name: string
	value: string
}

export type BibItem =
	| { kind: 'entry'; id: string; type: string; key: string; fields: BibField[] }
	| { kind: 'string'; id: string; name: string; value: string }
	| { kind: 'preamble'; id: string; value: string }
	| { kind: 'raw'; id: string; text: string }

export interface BibEntryType {
	/** Raw BibTeX type, e.g. `book`. */
	type: string
	/** Human-friendly name, e.g. `Book`. */
	name: string
	/** FontAwesome icon name. */
	icon: string
	description: string
}

/** Standard BibTeX entry types; anything else is treated as `misc`. */
export const BIB_ENTRY_TYPES: BibEntryType[] = [
	{ type: 'article', name: 'Article', icon: 'newspaper', description: 'An article from a journal or magazine' },
	{ type: 'book', name: 'Book', icon: 'book', description: 'A book with a publisher' },
	{ type: 'booklet', name: 'Booklet', icon: 'book-open', description: 'A bound work without a formal publisher' },
	{ type: 'conference', name: 'Conference', icon: 'users', description: 'An article in conference proceedings' },
	{ type: 'inbook', name: 'Book chapter', icon: 'book', description: 'A part of a book (chapter, section…)' },
	{ type: 'incollection', name: 'Collection chapter', icon: 'book', description: 'A titled part of a larger collection' },
	{ type: 'inproceedings', name: 'In proceedings', icon: 'file-lines', description: 'An article in conference proceedings' },
	{ type: 'manual', name: 'Manual', icon: 'book', description: 'Technical or reference documentation' },
	{ type: 'masterthesis', name: 'Master thesis', icon: 'graduation-cap', description: "A master's thesis" },
	{ type: 'misc', name: 'Miscellaneous', icon: 'file', description: "Anything that doesn't fit another type" },
	{ type: 'phdthesis', name: 'PhD thesis', icon: 'graduation-cap', description: 'A doctoral dissertation' },
	{ type: 'proceedings', name: 'Proceedings', icon: 'users', description: 'The proceedings of a conference' },
	{ type: 'techreport', name: 'Technical report', icon: 'file-lines', description: 'A report published by an institution' },
	{ type: 'unpublished', name: 'Unpublished', icon: 'file', description: 'A work not formally published' },
	{ type: 'software', name: 'Software', icon: 'code', description: 'Software, a program or library' },
	{ type: 'dataset', name: 'Dataset', icon: 'database', description: 'A dataset or data collection' },
	{ type: 'www', name: 'Web resource', icon: 'globe', description: 'A web resource (BibTeX convention)' },
	{ type: 'mvbook', name: 'Multi-volume book', icon: 'book', description: 'A book published in multiple volumes' },
	{ type: 'mvcollection', name: 'Multi-volume collection', icon: 'book', description: 'A multi-volume collection' },
	{ type: 'suppbook', name: 'Supplementary book', icon: 'book', description: 'A supplementary part of a book' },
	{ type: 'mvproceedings', name: 'Multi-volume proceedings', icon: 'users', description: 'Proceedings in multiple volumes' },
	{ type: 'thesis', name: 'Thesis', icon: 'graduation-cap', description: 'A thesis (generic)' },
	{ type: 'report', name: 'Report', icon: 'file-lines', description: 'A technical or research report' },
	{ type: 'patent', name: 'Patent', icon: 'certificate', description: 'A granted patent' },
	{ type: 'online', name: 'Online', icon: 'globe', description: 'An online resource' },
	{ type: 'electronic', name: 'Electronic', icon: 'globe', description: 'An electronic resource' },
]

const STANDARD_TYPES = new Set(BIB_ENTRY_TYPES.map((entry) => entry.type))

export function makeId(): string {
	return Math.random().toString(36).slice(2, 10)
}

function findMatchingBrace(source: string, openIndex: number): number {
	let depth = 0
	for (let i = openIndex; i < source.length; i++) {
		if (source[i] === '{') {
			depth++
		} else if (source[i] === '}') {
			depth--
			if (depth === 0) {
				return i
			}
		}
	}
	return -1
}

/** Split on a single-char delimiter at top level (respecting `{}` and `""`). */
function splitTopLevel(text: string, delimiter: string): string[] {
	const parts: string[] = []
	let depth = 0
	let inQuote = false
	let current = ''
	for (let i = 0; i < text.length; i++) {
		const ch = text[i]
		if (inQuote) {
			current += ch
			if (ch === '\\') {
				current += text[i + 1] ?? ''
				i++
			} else if (ch === '"') {
				inQuote = false
			}
			continue
		}
		if (ch === '"') {
			inQuote = true
			current += ch
			continue
		}
		if (ch === '{') {
			depth++
			current += ch
			continue
		}
		if (ch === '}') {
			depth--
			current += ch
			continue
		}
		if (ch === delimiter && depth === 0) {
			parts.push(current)
			current = ''
			continue
		}
		current += ch
	}
	parts.push(current)
	return parts
}

/** Turn a raw field value (`{…}`, `"…"`, `a # b`, bare) into its inner text. */
function parseValue(raw: string): string {
	const trimmed = raw.trim()
	if (trimmed === '') {
		return ''
	}
	const parts = splitTopLevel(trimmed, '#')
	if (parts.length > 1) {
		return parts.map((part) => parseValue(part)).join('')
	}
	if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
		return trimmed.slice(1, -1)
	}
	if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
		return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\')
	}
	return trimmed
}

function parseEntry(type: string, inner: string): BibItem {
	const parts = splitTopLevel(inner, ',')
	const key = (parts.shift() ?? '').trim()
	const fields: BibField[] = []
	for (const part of parts) {
		const eq = part.indexOf('=')
		if (eq === -1) {
			continue
		}
		const name = part.slice(0, eq).trim().toLowerCase()
		const value = parseValue(part.slice(eq + 1).trim())
		fields.push({ id: makeId(), name, value })
	}
	return { kind: 'entry', id: makeId(), type, key, fields }
}

function parseStringMacro(inner: string): { name: string; value: string } {
	const eq = inner.indexOf('=')
	if (eq === -1) {
		return { name: inner.trim(), value: '' }
	}
	return { name: inner.slice(0, eq).trim(), value: parseValue(inner.slice(eq + 1).trim()) }
}

function parseBlock(source: string, at: number): { item: BibItem; end: number } | null {
	const typeMatch = /^@(\w+)/.exec(source.slice(at))
	if (!typeMatch) {
		return null
	}
	let type = typeMatch[1].toLowerCase()
	let i = at + typeMatch[0].length
	while (i < source.length && /\s/.test(source[i])) {
		i++
	}
	if (source[i] !== '{') {
		return null
	}
	const close = findMatchingBrace(source, i)
	if (close === -1) {
		return null
	}
	const inner = source.slice(i + 1, close)
	const end = close + 1

	if (type === 'comment') {
		return { item: { kind: 'raw', id: makeId(), text: source.slice(at, end) }, end }
	}
	if (type === 'string') {
		const macro = parseStringMacro(inner)
		return { item: { kind: 'string', id: makeId(), name: macro.name, value: macro.value }, end }
	}
	if (type === 'preamble') {
		return { item: { kind: 'preamble', id: makeId(), value: inner.trim() }, end }
	}
	if (!STANDARD_TYPES.has(type)) {
		type = 'misc'
	}
	return { item: parseEntry(type, inner), end }
}

/**
 * Parse a `.bib` document. Text outside `@…{…}` blocks and `@comment{…}`
 * blocks are kept as raw items (preserved on save, not shown in the editor).
 */
export function parseBib(source: string): BibItem[] {
	const items: BibItem[] = []
	let i = 0
	let rawStart = 0
	while (i < source.length) {
		const at = source.indexOf('@', i)
		if (at === -1) {
			const rest = source.slice(rawStart).trim()
			if (rest) {
				items.push({ kind: 'raw', id: makeId(), text: rest })
			}
			break
		}
		const raw = source.slice(rawStart, at).trim()
		if (raw) {
			items.push({ kind: 'raw', id: makeId(), text: raw })
		}
		const parsed = parseBlock(source, at)
		if (parsed) {
			items.push(parsed.item)
			i = parsed.end
		} else {
			i = at + 1
		}
		rawStart = i
	}
	return items
}

export function serializeBib(items: BibItem[]): string {
	const parts: string[] = []
	for (const item of items) {
		if (item.kind === 'raw') {
			parts.push(item.text)
		} else if (item.kind === 'string') {
			parts.push(`@string{${item.name} = {${item.value}}}`)
		} else if (item.kind === 'preamble') {
			parts.push(`@preamble{${item.value}}`)
		} else {
			const fields = item.fields.map((field) => `  ${field.name} = {${field.value}}`).join(',\n')
			parts.push(`@${item.type}{${item.key},\n${fields}\n}`)
		}
	}
	return parts.join('\n\n')
}
