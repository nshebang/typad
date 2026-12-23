/**
 * Read the files a Typst document references (bibliographies, citation
 * styles, images, other .typ files) from the document's Nextcloud directory,
 * so they can be sent to the compiler alongside the main source.
 *
 * Only files actually referenced by the main source — and transitively by
 * imported/included .typ files — are fetched. Walking and downloading the
 * whole directory tree would fetch unrelated files in large folders (e.g. a
 * document stored in the user's root folder) on every keystroke.
 *
 * References are resolved relative to the file containing them, with a
 * leading '/' resolving from the document's own directory. Each file is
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

/** File extensions that can be a Typst project reference. */
const REFERENCE_EXTENSIONS = new Set([
	...TEXT_EXTENSIONS,
	'png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'pdf', 'eps', 'ttf', 'otf',
	'bin', 'dat',
])

/** Maximum number of referenced files read (best effort beyond this). */
const MAX_FILES = 500

const STRING_LITERAL_RE = /"(?:[^"\\]|\\.)*"/g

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

function parseStringToken(token: string): string {
	return token.slice(1, -1).replace(/\\(.)/g, '$1')
}

/** Extract the arguments and source index of every call to $name. */
function collectCallArguments(source: string, name: string): Array<{ args: string; index: number }> {
	const calls: Array<{ args: string; index: number }> = []
	const callRe = new RegExp(`\\b${name}\\s*\\(`, 'g')

	for (const match of source.matchAll(callRe)) {
		const start = (match.index ?? 0) + match[0].length
		let depth = 1
		let inString = false
		let escaped = false
		for (let i = start; i < source.length; i++) {
			const char = source[i]
			if (inString) {
				if (escaped) {
					escaped = false
				} else if (char === '\\') {
					escaped = true
				} else if (char === '"') {
					inString = false
				}
				continue
			}
			if (char === '"') {
				inString = true
			} else if (char === '(') {
				depth++
			} else if (char === ')') {
				depth--
				if (depth === 0) {
					calls.push({ args: source.slice(start, i), index: match.index ?? 0 })
					break
				}
			}
		}
	}
	return calls
}

function collectStringTokens(text: string): string[] {
	return [...text.matchAll(STRING_LITERAL_RE)].map((match) => parseStringToken(match[0]))
}

/**
 * Extract the file paths referenced by Typst source.
 *
 * Handles `#include`/`#import`, `#image()`, `#bibliography()` (including
 * tuple arguments and styles) and the data-reading functions
 * `read/json/yaml/toml/csv/xml/cbor`. Package imports and remote URLs are
 * ignored, as are literals without a recognized file extension.
 */
export function extractReferencePaths(source: string): string[] {
	const candidates: Array<{ path: string; index: number }> = []

	const add = (raw: string, index: number): void => {
		const path = raw.trim()
		if (path === '' || path.startsWith('@') || /^[a-z][a-z0-9+.-]*:/i.test(path)) {
			return
		}
		if (!REFERENCE_EXTENSIONS.has(extensionOf(path))) {
			return
		}
		candidates.push({ path, index })
	}

	// #include "file.typ" / #import "file.typ": ... / include("file.typ")
	for (const match of source.matchAll(
		/(?:^|[^\w-])(?:include|import)\s*(?:\(\s*)?("(?:[^"\\]|\\.)*")/g,
	)) {
		add(parseStringToken(match[1]), match.index ?? 0)
	}

	// image("..."), read("..."), json("..."), ...
	for (const match of source.matchAll(
		/\b(?:image|read|json|yaml|toml|csv|xml|cbor)\s*\(\s*("(?:[^"\\]|\\.)*")/g,
	)) {
		add(parseStringToken(match[1]), match.index ?? 0)
	}

	// bibliography("refs.bib"), bibliography(("a.bib", "b.bib"), style: "ieee.csl")
	for (const call of collectCallArguments(source, 'bibliography')) {
		for (const literal of collectStringTokens(call.args)) {
			add(literal, call.index)
		}
	}

	candidates.sort((a, b) => a.index - b.index)
	const paths: string[] = []
	const seen = new Set<string>()
	for (const candidate of candidates) {
		if (!seen.has(candidate.path)) {
			seen.add(candidate.path)
			paths.push(candidate.path)
		}
	}
	return paths
}

/** Resolve a reference relative to $baseDir, within the document's tree. */
function normalizeRelative(baseDir: string, reference: string): string | null {
	const raw = reference.replace(/\\/g, '/')
	const combined = raw.startsWith('/')
		? raw.slice(1)
		: (baseDir === '' ? raw : `${baseDir}/${raw}`)
	const segments: string[] = []
	for (const segment of combined.split('/')) {
		if (segment === '' || segment === '.') {
			continue
		}
		if (segment === '..') {
			if (segments.length === 0) {
				return null
			}
			segments.pop()
			continue
		}
		segments.push(segment)
	}
	return segments.length === 0 ? null : segments.join('/')
}

function dirnameOf(relative: string): string {
	const index = relative.lastIndexOf('/')
	return index >= 0 ? relative.slice(0, index) : ''
}

interface ReadFileResult {
	file: CompileFile
	text: string | null
}

async function readFile(
	client: ReturnType<typeof getClient>,
	dir: string,
	relativeName: string,
): Promise<ReadFileResult> {
	const path = davPath(joinPath(dir, relativeName))
	if (TEXT_EXTENSIONS.has(extensionOf(relativeName))) {
		const content = await client.getFileContents(path, { format: 'text' })
		const text = typeof content === 'string' ? content : String(content)
		return {
			file: { name: relativeName, content: text, binary: false },
			text,
		}
	}
	const buffer = await client.getFileContents(path, {
		format: 'binary',
	}) as ArrayBuffer
	return {
		file: {
			name: relativeName,
			content: arrayBufferToBase64(buffer),
			binary: true,
		},
		text: null,
	}
}

/**
 * Read the project files referenced by a Typst document, excluding the
 * document itself. Imports/includes are followed recursively; each file's
 * `name` is its path relative to `dir` (e.g. 'chapters/one.typ').
 *
 * Best effort: missing or unreadable references are skipped, and reading
 * stops at MAX_FILES files. Returns an empty array on total failure.
 */
export async function readProjectFiles(
	source: string,
	dir: string,
	mainName?: string,
): Promise<CompileFile[]> {
	const files: CompileFile[] = []
	try {
		const client = getClient()
		const visited = new Set<string>()
		const mainRelative = mainName ? normalizeRelative('', mainName) : null
		if (mainRelative !== null) {
			visited.add(mainRelative)
		}

		const queue: Array<{ relative: string; source: string }> = [
			{ relative: mainRelative ?? '', source },
		]
		while (queue.length > 0 && files.length < MAX_FILES) {
			const current = queue.shift()
			if (current === undefined) {
				break
			}
			const baseDir = dirnameOf(current.relative)
			for (const reference of extractReferencePaths(current.source)) {
				if (files.length >= MAX_FILES) {
					break
				}
				const relative = normalizeRelative(baseDir, reference)
				if (relative === null || visited.has(relative)) {
					continue
				}
				visited.add(relative)
				try {
					const read = await readFile(client, dir, relative)
					files.push(read.file)
					if (extensionOf(relative) === 'typ' && read.text !== null) {
						queue.push({ relative, source: read.text })
					}
				} catch {
					// Skip missing or unreadable referenced files.
				}
			}
		}
	} catch {
		return files
	}
	return files
}
