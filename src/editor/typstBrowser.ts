/**
 * Browser-side Typst compilation client.
 *
 * Talks to the same-origin compilation worker (typstWorker.ts) and exposes
 * the same boundary as the native server-side compiler, so Preview.vue and
 * App.vue do not need to know which mode is active.
 *
 * The mode is chosen in Settings → Compiler (native server binary by
 * default, browser WASM as an opt-in). The URL parameters ?compile=browser
 * and ?compile=native override the setting for a single page load (used by
 * the test harnesses).
 */
import { getRequestToken } from '@nextcloud/auth'
import { fetchSystemFonts, systemFontDownloadUrl } from './fonts'
import type { CompileFile } from './typst'
import { preferences } from './useEditorStore'

interface BrowserAdminFont {
	name: string
	size: number
	url: string
}

interface BrowserFontManifest {
	version: number
	requestToken: string
	fonts: BrowserAdminFont[]
}

let fontManifest: Promise<BrowserFontManifest> | null = null
let fontManifestVersion = 0

function getFontManifest(): Promise<BrowserFontManifest> {
	if (fontManifest === null) {
		const version = fontManifestVersion
		const promise = (async () => {
			const data = await fetchSystemFonts()
			return {
				version,
				requestToken: getRequestToken() ?? '',
				fonts: data.fonts.map((font) => ({
					name: font.name,
					size: font.size,
					url: systemFontDownloadUrl(font.name),
				})),
			}
		})()
		promise.catch(() => {
			if (fontManifest === promise) {
				fontManifest = null
			}
		})
		fontManifest = promise
	}
	return fontManifest
}

/**
 * Forget cached admin-font metadata so the next compilation fetches the
 * current list and the worker rebuilds its compiler if fonts changed.
 */
export function reloadBrowserFonts(): void {
	fontManifest = null
	fontManifestVersion++
}

/**
 * URL of the emitted worker bundle (js/typad-typst-worker.mjs). This is a
 * static asset, not an app route, so it is built with OC.filePath (which
 * respects the webroot) rather than generateUrl (which prepends index.php).
 */
function workerScriptUrl(): string {
	const oc = (
		window as unknown as {
			OC?: { filePath?: (app: string, type: string, file: string) => string }
		}
	).OC
	const path = oc?.filePath
		? oc.filePath('typad', '', 'js/typad-typst-worker.mjs')
		: '/apps/typad/js/typad-typst-worker.mjs'
	// OC.filePath has no cache-buster; Nextcloud caches static files for months.
	const version = typeof __TYPAD_WORKER_VERSION__ !== 'undefined'
		? __TYPAD_WORKER_VERSION__
		: ''
	return version !== '' ? `${path}?v=${encodeURIComponent(version)}` : path
}

/** Whether browser-side compilation is active for this page load. */
export function isBrowserCompileMode(): boolean {
	const param = new URLSearchParams(window.location.search).get('compile')
	if (param === 'browser') {
		return true
	}
	if (param === 'native') {
		return false
	}
	return preferences.compileMode === 'browser'
}

interface WorkerResult {
	svg?: string[]
	pdf?: Uint8Array
}

let worker: Worker | null = null
let nextMessageId = 1
const pending = new Map<
	number,
	{ resolve: (result: WorkerResult) => void; reject: (error: Error) => void }
>()

function getWorker(): Worker {
	if (worker === null) {
		worker = new Worker(workerScriptUrl(), { type: 'module', name: 'typad-typst-compiler' })
		worker.onmessage = (event: MessageEvent) => {
			const { id, ok, svg, pdf, error } = event.data as {
				id: number
				ok: boolean
				svg?: string[]
				pdf?: Uint8Array
				error?: string
			}
			const entry = pending.get(id)
			if (!entry) {
				return
			}
			pending.delete(id)
			if (ok) {
				entry.resolve({ svg, pdf })
			} else {
				entry.reject(new Error(error || 'Browser-side compilation failed'))
			}
		}
		worker.onerror = (event: ErrorEvent) => {
			const error = new Error(
				`Typst compilation worker failed: ${event.message || 'unknown worker error'}`,
			)
			for (const entry of pending.values()) {
				entry.reject(error)
			}
			pending.clear()
			worker = null
		}
		console.info(
			'[typad] browser-side Typst compilation active (worker: ' + workerScriptUrl() + ')',
		)
	}
	return worker
}

async function compileInWorker(
	format: 'svg' | 'pdf',
	source: string,
	files: CompileFile[],
): Promise<WorkerResult> {
	let manifest: BrowserFontManifest
	try {
		manifest = await getFontManifest()
	} catch (error) {
		// Font metadata is optional: fall back to Typst's default fonts.
		console.warn(
			'[typad] could not load admin fonts for browser-side compilation:',
			error,
		)
		manifest = { version: fontManifestVersion, requestToken: '', fonts: [] }
	}
	return new Promise((resolve, reject) => {
		const id = nextMessageId++
		pending.set(id, { resolve, reject })
		getWorker().postMessage({
			id,
			type: 'compile',
			format,
			source,
			files,
			adminFonts: manifest.fonts,
			requestToken: manifest.requestToken,
			fontsRevision: manifest.version,
		})
	})
}

/** Join per-page SVG strings for the existing single-slot preview. */
function joinSvgPages(pages: string[]): string {
	if (pages.length === 0) {
		return ''
	}
	if (pages.length === 1) {
		return pages[0]
	}
	return (
		'<div class="typad-browser-pages">'
		+ pages
			.map((page) => `<div class="typad-browser-page">${page}</div>`)
			.join('')
		+ '</div>'
	)
}

/** Compile Typst source to joined SVG page markup in the browser worker. */
export async function compileTypstToSvgBrowser(
	source: string,
	files: CompileFile[] = [],
): Promise<string> {
	const { svg } = await compileInWorker('svg', source, files)
	return joinSvgPages(svg ?? [])
}

/** Compile Typst source to PDF bytes in the browser worker. */
export async function compileTypstToPdfBrowser(
	source: string,
	files: CompileFile[] = [],
): Promise<Uint8Array> {
	const { pdf } = await compileInWorker('pdf', source, files)
	if (!pdf) {
		throw new Error('Browser-side compilation produced no PDF')
	}
	return pdf
}
