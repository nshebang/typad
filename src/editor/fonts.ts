/**
 * Admin system-fonts API: list, download, upload and delete TTF/OTF fonts
 * stored in the app-data directory and made available to the Typst compilers.
 */
import { generateUrl } from '@nextcloud/router'
import { getRequestToken } from '@nextcloud/auth'

export interface SystemFont {
	name: string
	size: number
}

export interface SystemFontsResponse {
	ok: boolean
	admin: boolean
	fonts: SystemFont[]
}

async function readJson(response: Response): Promise<SystemFontsResponse & { error?: string }> {
	const data = await response.json() as SystemFontsResponse & { error?: string }
	if (!response.ok) {
		throw new Error(data.error ?? `Request failed (HTTP ${response.status}).`)
	}
	return data
}

/** List fonts and whether the current user is an admin. */
export async function fetchSystemFonts(): Promise<SystemFontsResponse> {
	const response = await fetch(generateUrl('/apps/typad/fonts'), {
		headers: { requesttoken: getRequestToken() },
	})
	return readJson(response)
}

/**
 * URL of the raw-download endpoint for a stored font.
 *
 * generateUrl() only substitutes `{placeholder}` segments; it does not append
 * extra params as a query string, so the query is built explicitly.
 */
export function systemFontDownloadUrl(name: string): string {
	return `${generateUrl('/apps/typad/fonts/download')}?name=${encodeURIComponent(name)}`
}

/** Download a stored font's raw bytes (any logged-in user). */
export async function fetchSystemFontFile(name: string): Promise<ArrayBuffer> {
	const response = await fetch(systemFontDownloadUrl(name), {
		headers: { requesttoken: getRequestToken() ?? '' },
	})
	if (!response.ok) {
		let message = `Request failed (HTTP ${response.status}).`
		try {
			const data = await response.json() as { error?: string }
			if (data.error) {
				message = data.error
			}
		} catch {
			// Non-JSON error body: keep the HTTP status message.
		}
		throw new Error(message)
	}
	return response.arrayBuffer()
}

/** Upload a TTF/OTF font (admin only). Returns the updated list. */
export async function uploadSystemFont(file: File): Promise<SystemFontsResponse> {
	const form = new FormData()
	form.append('file', file, file.name)
	const response = await fetch(generateUrl('/apps/typad/fonts'), {
		method: 'POST',
		headers: { requesttoken: getRequestToken() },
		body: form,
	})
	return readJson(response)
}

/** Delete a font by name (admin only). Returns the updated list. */
export async function deleteSystemFont(name: string): Promise<SystemFontsResponse> {
	const response = await fetch(generateUrl('/apps/typad/fonts'), {
		method: 'DELETE',
		headers: {
			'Content-Type': 'application/json',
			requesttoken: getRequestToken(),
		},
		body: JSON.stringify({ name }),
	})
	return readJson(response)
}
