export type FileKind = 'typ' | 'bib' | 'markdown' | 'xml' | 'css' | 'other'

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
