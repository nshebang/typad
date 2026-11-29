import { markdown } from '@codemirror/lang-markdown'
import { xml } from '@codemirror/lang-xml'
import { css } from '@codemirror/lang-css'
import { HighlightStyle, StreamLanguage } from '@codemirror/language'
import type { Extension } from '@codemirror/state'
import { tags } from '@lezer/highlight'
import type { FileKind } from './fileTypes'
import { typstLanguage } from './typstLanguage'

/** Minimal BibTeX highlighting (the @entry blocks, keys and fields). */
export const bibLanguage = StreamLanguage.define({
	name: 'bibtex',
	token(stream) {
		if (stream.match(/^\s*@[a-zA-Z]+\s*\{/)) {
			return 'keyword'
		}
		if (stream.match(/@[a-zA-Z]+/)) {
			return 'keyword'
		}
		if (stream.match(/[a-zA-Z]+\s*(?==)/)) {
			return 'propertyName'
		}
		if (stream.match(/\{[^}]*\}/)) {
			return 'string'
		}
		if (stream.match(/\d+/)) {
			return 'number'
		}
		stream.next()
		return null
	},
})

/** Cohesive, pastel highlight style driven by the accent palette. */
export const editorHighlightStyle = HighlightStyle.define([
	{ tag: tags.comment, color: 'var(--color-text-maxcontrast)', fontStyle: 'italic' },
	{ tag: tags.string, color: 'var(--typad-accent-deep)' },
	{ tag: tags.keyword, color: 'var(--typad-accent)' },
	{ tag: tags.labelName, color: 'var(--typad-accent-deep)' },
	{ tag: tags.propertyName, color: 'var(--typad-accent-deep)' },
	{ tag: tags.number, color: 'var(--color-text-maxcontrast)' },
	{ tag: tags.heading, color: 'var(--color-main-text)', fontWeight: '700' },
	{ tag: tags.link, color: 'var(--typad-accent-deep)' },
	{ tag: tags.url, color: 'var(--typad-accent-deep)' },
	{ tag: tags.tagName, color: 'var(--typad-accent)' },
	{ tag: tags.attributeName, color: 'var(--typad-accent-deep)' },
	{ tag: tags.emphasis, fontStyle: 'italic' },
	{ tag: tags.strong, fontWeight: '700' },
])

/** Resolve the CodeMirror language extension for a file kind. */
export function getLanguage(kind: FileKind): Extension | null {
	switch (kind) {
		case 'typ':
			return typstLanguage.extension
		case 'bib':
			return bibLanguage.extension
		case 'markdown':
			return markdown()
		case 'xml':
			return xml()
		case 'css':
			return css()
		default:
			return null
	}
}
