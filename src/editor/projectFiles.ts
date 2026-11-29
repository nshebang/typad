/**
 * Read the files a Typst document may reference (bibliographies, citation
 * styles, images, other .typ files) from the document's Nextcloud directory,
 * so they can be sent to the compiler alongside the main source.
 */
import { getClient, getRootPath } from '@nextcloud/files/dav'
import type { CompileFile } from './typst'

const TEXT_EXTENSIONS = new Set(['typ', 'bib', 'csl', 'json', 'yml', 'yaml', 'toml', 'txt', 'md', 'csv', 'tex', 'xml', 'css'])

function davPath(path: string): string {
	const root = getRootPath().replace(/\/+$/, '')
	const clean = path.startsWith('/') ? path : `/${path}`
	return `${root}${clean}`
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
	const bytes = new Uint8Array(buffer)
	const chunk = 0x8000
	let binary = ''
	for (let i = 0; i < bytes.length; i += chunk) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
	}
	return btoa(binary)
}

interface DavEntry {
	basename: string
	type: 'file' | 'directory'
}

/**
 * List and read the sibling files of a document, excluding the document
 * itself. Returns an empty array on any failure (best effort).
 */
export async function readProjectFiles(dir: string, mainName?: string): Promise<CompileFile[]> {
	try {
		const client = getClient()
		const entries = await client.getDirectoryContents(davPath(dir), { details: false }) as DavEntry[]
		const files: CompileFile[] = []

		for (const entry of entries) {
			if (entry.type !== 'file' || entry.basename === mainName) {
				continue
			}
			const ext = entry.basename.split('.').pop()?.toLowerCase() ?? ''
			try {
				if (TEXT_EXTENSIONS.has(ext)) {
					const content = await client.getFileContents(davPath(`${dir}/${entry.basename}`), { format: 'text' })
					files.push({ name: entry.basename, content: typeof content === 'string' ? content : String(content), binary: false })
				} else {
					const buffer = await client.getFileContents(davPath(`${dir}/${entry.basename}`), { format: 'binary' }) as ArrayBuffer
					files.push({ name: entry.basename, content: arrayBufferToBase64(buffer), binary: true })
				}
			} catch {
				// skip unreadable files
			}
		}

		return files
	} catch {
		return []
	}
}
