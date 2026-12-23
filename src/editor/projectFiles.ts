/**
 * Read the files a Typst document may reference (bibliographies, citation
 * styles, images, other .typ files) from the document's Nextcloud directory
 * tree, so they can be sent to the compiler alongside the main source.
 *
 * The directory is walked recursively: a document may `#include` or
 * `#image()` files in subdirectories (e.g. `chapters/one.typ`). Each file is
 * returned with its path relative to the document's directory, using '/'
 * separators, so both compile backends can rebuild the same layout:
 * - native: TypstService writes the files into a temporary work directory
 * - browser: the worker adds them to the compiler's in-memory file system
 */
import { getClient } from '@nextcloud/files/dav'
import { davPath, joinPath } from './dav'
import type { CompileFile } from './typst'

const TEXT_EXTENSIONS = new Set([
	'typ', 'bib', 'csl', 'json', 'yml', 'yaml', 'toml', 'txt', 'md', 'csv',
	'tex', 'xml', 'css',
])

/** Maximum directory depth walked below the document's directory. */
const MAX_DEPTH = 10

/** Maximum number of project files read (best effort beyond this). */
const MAX_FILES = 500

interface DavEntry {
	basename: string
	type: 'file' | 'directory'
}

function extensionOf(name: string): string {
	return name.split('.').pop()?.toLowerCase() ?? ''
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

async function readEntry(
	client: ReturnType<typeof getClient>,
	dir: string,
	entry: DavEntry,
	relativeName: string,
): Promise<CompileFile> {
	const path = davPath(joinPath(dir, entry.basename))
	if (TEXT_EXTENSIONS.has(extensionOf(entry.basename))) {
		const content = await client.getFileContents(path, { format: 'text' })
		return {
			name: relativeName,
			content: typeof content === 'string' ? content : String(content),
			binary: false,
		}
	}
	const buffer = await client.getFileContents(path, {
		format: 'binary',
	}) as ArrayBuffer
	return {
		name: relativeName,
		content: arrayBufferToBase64(buffer),
		binary: true,
	}
}

/**
 * List and read the project files below a document's directory, excluding
 * the document itself. Subdirectories are walked recursively; each file's
 * `name` is its path relative to `dir` (e.g. 'chapters/one.typ').
 *
 * Best effort: unreadable files and unlistable subdirectories are skipped,
 * hidden entries (dotfiles) are ignored, and the walk stops at MAX_DEPTH
 * levels or MAX_FILES files. Returns an empty array on total failure.
 */
export async function readProjectFiles(
	dir: string,
	mainName?: string,
): Promise<CompileFile[]> {
	const files: CompileFile[] = []
	try {
		const client = getClient()

		const walk = async (currentDir: string, prefix: string, depth: number): Promise<void> => {
			if (depth > MAX_DEPTH || files.length >= MAX_FILES) {
				return
			}
			let entries: DavEntry[]
			try {
				entries = await client.getDirectoryContents(
					davPath(currentDir),
					{ details: false },
				) as DavEntry[]
			} catch {
				// Unlistable directory: skip this subtree.
				return
			}

			for (const entry of entries) {
				if (files.length >= MAX_FILES) {
					return
				}
				if (entry.basename.startsWith('.')) {
					continue
				}
				if (entry.type === 'directory') {
					await walk(
						joinPath(currentDir, entry.basename),
						`${prefix}${entry.basename}/`,
						depth + 1,
					)
					continue
				}
				if (entry.type !== 'file') {
					continue
				}
				if (prefix === '' && entry.basename === mainName) {
					continue
				}
				try {
					files.push(
						await readEntry(client, currentDir, entry, `${prefix}${entry.basename}`),
					)
				} catch {
					// Skip unreadable files.
				}
			}
		}

		await walk(dir, '', 0)
	} catch {
		return []
	}
	return files
}
