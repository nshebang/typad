/**
 * Typst compilation via the server-side compiler (a bundled native `typst`
 * binary, see lib/Service/TypstService.php).
 *
 * The document and its sibling files (bibliographies, styles, images, other
 * .typ files) are compiled on the Nextcloud server itself — nothing leaves
 * the user's own instance.
 */
import { generateUrl } from '@nextcloud/router'
import { getRequestToken } from '@nextcloud/auth'

export interface CompileFile {
	/** File name (basename), relative to the main document. */
	name: string
	/** Text content, or base64 for binary files. */
	content: string
	/** Whether `content` is base64-encoded binary data. */
	binary: boolean
}

async function request(source: string, format: 'pdf' | 'svg', files: CompileFile[] = []): Promise<Response> {
	const response = await fetch(generateUrl('/apps/typad/compile'), {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			requesttoken: getRequestToken(),
		},
		body: JSON.stringify({ source, format, files }),
	})

	if (!response.ok) {
		let message = `Typst compilation failed (HTTP ${response.status}).`
		try {
			const data = await response.json() as { error?: string }
			if (data.error) {
				message = data.error
			}
		} catch {
			// non-JSON error body
		}
		throw new Error(message)
	}

	return response
}

/** Compile Typst source to a PDF buffer. Throws with diagnostics on error. */
export async function compileTypstToPdf(source: string, files: CompileFile[] = []): Promise<Uint8Array> {
	const response = await request(source, 'pdf', files)
	return new Uint8Array(await response.arrayBuffer())
}

/** Compile Typst source to an SVG string (used by the live preview). */
export async function compileTypstToSvg(source: string, files: CompileFile[] = []): Promise<string> {
	const response = await request(source, 'svg', files)
	const data = await response.json() as { svg?: string }
	return data.svg ?? ''
}
