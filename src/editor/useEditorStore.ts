import { reactive, watch } from 'vue'
import { applyAccent, getNextcloudAccent } from './palette'

export interface Preferences {
	accent: string
	lineNumbers: boolean
	wordWrap: boolean
	autosave: boolean
	zoom: number
	livePreview: boolean
	previewDelay: number
	theme: string
	/** Show vertical ruler lines (e.g. "80" or "80,100"). */
	rulerEnabled: boolean
	rulerColumns: string
	/** Vim-style `s///` search/replace in Ctrl+F. */
	regexpSearch: boolean
	/** Modal vim editing (INSERT/NORMAL/VISUAL/…). */
	vimMode: boolean
	/** Generic CSS family for the editor (specific font follows NC/browser). */
	fontFamily: 'monospace' | 'serif' | 'sans-serif'
}

const STORAGE_KEY = 'typad.preferences.v1'

function load(): Preferences {
	const defaults: Preferences = {
		accent: getNextcloudAccent(),
		lineNumbers: true,
		wordWrap: true,
		autosave: true,
		zoom: 100,
		livePreview: true,
		previewDelay: 300,
		theme: 'default',
		rulerEnabled: true,
		rulerColumns: '80',
		regexpSearch: false,
		vimMode: false,
		fontFamily: 'monospace',
	}
	try {
		const raw = localStorage.getItem(STORAGE_KEY)
		if (raw) {
			return { ...defaults, ...(JSON.parse(raw) as Partial<Preferences>) }
		}
	} catch {
		// ignore malformed storage
	}
	return defaults
}

/** User-tunable editor preferences, persisted in localStorage. */
export const preferences = reactive<Preferences>(load())

// Apply the accent immediately so the first paint already uses it.
applyAccent(preferences.accent)

watch(preferences, (value) => {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
	applyAccent(value.accent)
}, { deep: true })

/** Apply persisted preferences (call once on startup). */
export function initPreferences(): void {
	applyAccent(preferences.accent)
}
