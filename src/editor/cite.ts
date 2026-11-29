/**
 * Citation-injector helpers: detect `#bibliography(...)` calls in a Typst
 * source and read the entries of the referenced `.bib` files.
 */
import { getClient, getRootPath } from '@nextcloud/files/dav'
import { parseBib, type BibItem } from './bib'

export interface BibliographySource {
	path: string
	label: string
}

export interface BibEntryInfo {
	key: string
	type: string
	title: string
	author: string
	year: string
}

/** Extract `#bibliography("file.bib", …)` sources from a `.typ` document. */
export function parseBibliographies(source: string): BibliographySource[] {
	const sources: BibliographySource[] = []
	const re = /#bibliography\s*\(\s*"([^"]+)"([^)]*)\)/g
	let match: RegExpExecArray | null
	while ((match = re.exec(source)) !== null) {
		const path = match[1]
		const style = /style:\s*"([^"]+)"/.exec(match[2])
		sources.push({ path, label: style ? `${path} · ${style[1]}` : path })
	}
	return sources
}

function field(entry: Extract<BibItem, { kind: 'entry' }>, name: string): string {
	return entry.fields.find((f) => f.name === name)?.value ?? ''
}

/** Read a `.bib` file (relative to the document directory) and list its entries. */
export async function loadBibliographyEntries(directory: string, path: string): Promise<BibEntryInfo[]> {
	const resolved = path.startsWith('/') ? path : `${directory.replace(/\/$/, '')}/${path}`
	const root = getRootPath().replace(/\/+$/, '')
	const davPath = `${root}${resolved.startsWith('/') ? resolved : `/${resolved}`}`

	const client = getClient()
	const content = await client.getFileContents(davPath, { format: 'text' })
	const text = typeof content === 'string' ? content : String(content)

	return parseBib(text)
		.filter((item): item is Extract<BibItem, { kind: 'entry' }> => item.kind === 'entry')
		.map((entry) => ({
			key: entry.key,
			type: entry.type,
			title: field(entry, 'title'),
			author: field(entry, 'author'),
			year: field(entry, 'year'),
		}))
}
