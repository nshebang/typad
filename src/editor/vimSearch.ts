import type { Text } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

export interface VimResult {
	message: string
}

export interface VimSearchCommand {
	range: 'current' | 'all' | { first: number; last: number }
	pattern: string
	replacement: string
	flags: string
}

/** Split on an unescaped delimiter, honouring `\/` escapes. */
function splitUnescaped(input: string, delimiter: string): string[] {
	const parts: string[] = []
	let current = ''
	for (let i = 0; i < input.length; i++) {
		const char = input[i]
		if (char === '\\' && input[i + 1] === delimiter) {
			current += delimiter
			i++
		} else if (char === delimiter) {
			parts.push(current)
			current = ''
		} else {
			current += char
		}
	}
	parts.push(current)
	return parts
}

/** Parse a `[range]s/pattern/replacement/flags` command (without the leading `:`). */
export function parseVimSearchCommand(input: string): VimSearchCommand | { error: string } {
	const trimmed = input.trim()
	if (trimmed.length === 0) {
		return { error: 'Type a command, e.g. %s/foo/bar/g' }
	}

	const rangeMatch = /^(%|\d+(?:,\d+)?)(?=s\/)/.exec(trimmed)
	let range: VimSearchCommand['range'] = 'current'
	let rest = trimmed
	if (rangeMatch) {
		const token = rangeMatch[1]
		if (token === '%') {
			range = 'all'
		} else if (token.includes(',')) {
			const [a, b] = token.split(',').map(Number)
			range = { first: a, last: b }
		} else {
			range = { first: Number(token), last: Number(token) }
		}
		rest = trimmed.slice(rangeMatch[0].length)
	}

	if (!rest.startsWith('s/')) {
		return { error: 'Invalid command. Use [range]s/pattern/replacement/flags' }
	}

	const parts = splitUnescaped(rest.slice(2), '/')
	const pattern = parts[0] ?? ''
	const replacement = parts[1] ?? ''
	const flags = parts[2] ?? ''

	if (pattern === '') {
		return { error: 'Missing pattern' }
	}

	return { range, pattern, replacement, flags }
}

/** Translate vim-style `\0`, `\1`…`\9` back-references into JS `$&`, `$1`… */
function normalizeReplacement(replacement: string): string {
	return replacement.replace(/\\([0-9])/g, (_match, digit: string) => (digit === '0' ? '$&' : `$${digit}`))
}

function plural(count: number, singular: string): string {
	return `${count} ${singular}${count === 1 ? '' : 'es'}`
}

function caseInsensitive(flags: string): boolean {
	return flags.includes('i') && !flags.includes('I')
}

function resolveRange(doc: Text, cursorLine: number, range: VimSearchCommand['range']): { from: number; to: number } {
	if (range === 'all') {
		return { from: 0, to: doc.length }
	}
	if (range === 'current') {
		const line = doc.line(Math.max(1, Math.min(cursorLine, doc.lines)))
		return { from: line.from, to: line.to }
	}
	const first = Math.max(1, Math.min(range.first, doc.lines))
	const last = Math.max(first, Math.min(range.last, doc.lines))
	return { from: doc.line(first).from, to: doc.line(last).to }
}

interface Match {
	from: number
	to: number
	matched: string
	replacement: string
}

function collectMatches(view: EditorView, command: string): { matches: Match[] } | { error: string } {
	const parsed = parseVimSearchCommand(command)
	if ('error' in parsed) {
		return parsed
	}

	const doc = view.state.doc
	const cursorLine = doc.lineAt(view.state.selection.main.head).number
	const { from, to } = resolveRange(doc, cursorLine, parsed.range)

	const insensitive = caseInsensitive(parsed.flags)
	let regex: RegExp
	let single: RegExp
	try {
		regex = new RegExp(parsed.pattern, `gm${insensitive ? 'i' : ''}`)
		single = new RegExp(parsed.pattern, `m${insensitive ? 'i' : ''}`)
	} catch (error) {
		return { error: `Invalid pattern: ${error instanceof Error ? error.message : String(error)}` }
	}

	const replacement = normalizeReplacement(parsed.replacement)
	const matches: Match[] = []
	for (const match of doc.toString().matchAll(regex)) {
		const index = match.index ?? 0
		const mFrom = index
		const mTo = index + match[0].length
		if (mFrom < from || mTo > to) {
			continue
		}
		matches.push({
			from: mFrom,
			to: mTo,
			matched: match[0],
			replacement: match[0].replace(single, replacement),
		})
	}
	return { matches }
}

/** Count matches of a `:s` command (respecting range and flags). */
export function countVimMatches(view: EditorView, command: string): number {
	const result = collectMatches(view, command)
	if ('error' in result) {
		return 0
	}
	return result.matches.length
}

export function runVimCommand(
	view: EditorView,
	command: string,
	confirm: (prompt: string) => boolean,
): VimResult | { error: string } {
	const parsed = parseVimSearchCommand(command)
	if ('error' in parsed) {
		return parsed
	}
	const collected = collectMatches(view, command)
	if ('error' in collected) {
		return collected
	}
	const matches = collected.matches

	if (matches.length === 0) {
		return { message: 'No matches' }
	}

	const flags = parsed.flags
	const reportOnly = flags.includes('n')
	// An empty replacement is treated as search-only (highlight + count), never
	// an accidental delete.
	const searchOnly = reportOnly || parsed.replacement === ''

	if (searchOnly) {
		view.dispatch({
			selection: { anchor: matches[0].from, head: matches[0].to },
			scrollIntoView: true,
		})
		return { message: plural(matches.length, 'match') }
	}

	if (flags.includes('c')) {
		let applied = 0
		const changes = []
		for (const match of matches) {
			if (confirm(`Replace "${match.matched}" with "${match.replacement}"?`)) {
				changes.push({ from: match.from, to: match.to, insert: match.replacement })
				applied++
			}
		}
		if (applied === 0) {
			return { message: 'Nothing replaced' }
		}
		view.dispatch({ changes, userEvent: 'input.replace' })
		return { message: `Replaced ${applied} of ${matches.length}` }
	}

	const toReplace = flags.includes('g') ? matches : [matches[0]]
	view.dispatch({
		changes: toReplace.map((match) => ({ from: match.from, to: match.to, insert: match.replacement })),
		userEvent: flags.includes('g') ? 'input.replace.all' : 'input.replace',
	})
	return { message: `Replaced ${plural(toReplace.length, 'match')}` }
}
