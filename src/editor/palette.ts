import { TinyColor } from '@ctrl/tinycolor'

/** Default accent: a calm, academic slate-blue. */
export const DEFAULT_ACCENT = '#5c7c99'

/** Read Nextcloud's user-chosen accent color (theming `--color-primary`). */
export function getNextcloudAccent(): string {
	try {
		const styles = getComputedStyle(document.documentElement)
		const accent = styles.getPropertyValue('--color-primary-element').trim()
			|| styles.getPropertyValue('--color-primary').trim()
		return accent || DEFAULT_ACCENT
	} catch {
		return DEFAULT_ACCENT
	}
}

export interface AccentPalette {
	/** Base accent color. */
	accent: string
	/** Darker accent for pressed/active states. */
	accentDeep: string
	/** Very pale accent for selections. */
	accentSoft: string
	/** Faint accent for hovers. */
	accentHover: string
	/** Muted accent for subtle highlights. */
	accentMuted: string
	/** Translucent accent for borders/focus rings. */
	accentBorder: string
}

/**
 * Derive a cohesive, pastel palette from a single accent color.
 * Translucent shades read correctly on both light and dark backgrounds.
 */
export function derivePalette(accent: string): AccentPalette {
	const raw = new TinyColor(accent)
	const base = raw.isValid ? raw : new TinyColor(DEFAULT_ACCENT)

	return {
		accent: base.toHexString(),
		accentDeep: base.darken(12).toHexString(),
		accentSoft: base.setAlpha(0.45).toRgbString(),
		accentHover: base.setAlpha(0.08).toRgbString(),
		accentMuted: base.setAlpha(0.3).toRgbString(),
		accentBorder: base.setAlpha(0.35).toRgbString(),
	}
}

/** Apply the palette as CSS custom properties on the document root. */
export function applyAccent(accent: string): void {
	const palette = derivePalette(accent)
	const root = document.documentElement

	root.style.setProperty('--typad-accent', palette.accent)
	root.style.setProperty('--typad-accent-deep', palette.accentDeep)
	root.style.setProperty('--typad-accent-soft', palette.accentSoft)
	root.style.setProperty('--typad-accent-hover', palette.accentHover)
	root.style.setProperty('--typad-accent-muted', palette.accentMuted)
	root.style.setProperty('--typad-accent-border', palette.accentBorder)
}
