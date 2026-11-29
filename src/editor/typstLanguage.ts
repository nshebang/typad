import { HighlightStyle, StreamLanguage } from '@codemirror/language'
import { tags } from '@lezer/highlight'

interface TypstState {
	inBlockComment: boolean
}

/**
 * A lightweight Typst language mode. It highlights the constructs most
 * relevant while writing: comments, strings, code-mode keywords
 * (#set, #let, #import, ...), labels/references, math and numbers.
 */
export const typstLanguage = StreamLanguage.define<TypstState>({
	name: 'typst',
	startState: () => ({ inBlockComment: false }),
	token(stream, state) {
		if (state.inBlockComment) {
			if (stream.match(/[\s\S]*?\*\//)) {
				state.inBlockComment = false
				return 'comment'
			}
			stream.skipToEnd()
			return 'comment'
		}

		if (stream.match(/\/\*/, true)) {
			state.inBlockComment = true
			return 'comment'
		}
		if (stream.match(/\/\/.*/)) {
			return 'comment'
		}
		if (stream.sol() && stream.match(/=+\s+/)) {
			return 'heading'
		}
		if (stream.match(/"[^"]*"/)) {
			return 'string'
		}
		if (stream.match(/\$[^$]*\$/)) {
			return 'keyword'
		}
		if (stream.match(/#(?:set|let|import|include|show|for|if|else|while|break|continue|return|context|none|auto|not|and|or|in|as)\b/)) {
			return 'keyword'
		}
		if (stream.match(/#[A-Za-z_][A-Za-z0-9_-]*/)) {
			return 'keyword'
		}
		if (stream.match(/<[A-Za-z][A-Za-z0-9_-]*>/)) {
			return 'labelName'
		}
		if (stream.match(/@[A-Za-z][A-Za-z0-9_-]*/)) {
			return 'labelName'
		}
		if (stream.match(/\b\d+(?:\.\d+)?\b/)) {
			return 'number'
		}
		stream.next()
		return null
	},
})

/** Cohesive, pastel highlight style driven by the accent palette. */
export const typstHighlightStyle = HighlightStyle.define([
	{ tag: tags.comment, color: 'var(--color-text-maxcontrast)', fontStyle: 'italic' },
	{ tag: tags.string, color: 'var(--typad-accent-deep)' },
	{ tag: tags.keyword, color: 'var(--typad-accent)' },
	{ tag: tags.labelName, color: 'var(--typad-accent-deep)' },
	{ tag: tags.number, color: 'var(--color-text-maxcontrast)' },
	{ tag: tags.heading, color: 'var(--color-main-text)', fontWeight: '700' },
])
