export type FileKind = 'typ' | 'bib' | 'markdown' | 'xml' | 'css' | 'other'

/**
 * Normalize a file node's extension for comparison.
 *
 * `INode.extension` (via @nextcloud/paths `extname()`) includes the leading
 * dot ('.typ'), and casing may vary — strip the dot and lowercase so
 * comparisons against bare extension names ('typ') work reliably.
 */
export function normalizeExtension(extension: string | null | undefined): string {
	return String(extension ?? '').replace(/^\./, '').toLowerCase()
}

/** Classify a file by its extension. */
export function detectKind(path: string): FileKind {
	const ext = path.split('.').pop()?.toLowerCase() ?? ''
	switch (ext) {
	case 'typ':
		return 'typ'
	case 'bib':
		return 'bib'
	case 'md':
	case 'markdown':
		return 'markdown'
	case 'xml':
	case 'html':
	case 'htm':
	case 'csl':
		return 'xml'
	case 'css':
		return 'css'
	default:
		return 'other'
	}
}
