/**
 * Admin system-fonts API: list, upload and delete TTF/OTF fonts stored in the
 * app-data directory and made available to the Typst compiler.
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
