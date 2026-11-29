<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Compartment, EditorState, type Extension } from '@codemirror/state'
import { EditorView, crosshairCursor, drawSelection, dropCursor, highlightActiveLine, highlightSpecialChars, keymap, lineNumbers, placeholder, rectangularSelection, scrollPastEnd } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab, redo as redoCommand, undo as undoCommand } from '@codemirror/commands'
import { bracketMatching, indentOnInput, syntaxHighlighting } from '@codemirror/language'
import { findNext, findPrevious, getSearchQuery, highlightSelectionMatches, replaceAll, replaceNext, search, SearchQuery, setSearchQuery } from '@codemirror/search'
import { editorHighlightStyle, getLanguage } from './languages'
import { preferences } from './useEditorStore'
import { parseRulerColumns, rulerExtension } from './ruler'
import { countVimMatches, runVimCommand, type VimResult } from './vimSearch'
import { buildVimExtension, vimMode } from './vim'
import type { FileKind } from './fileTypes'

export interface EditorHandle {
	focus(): void
	wrap(before: string, after: string, placeholder: string): void
	lineStart(prefix: string, placeholder: string): void
	goToLine(line: number): void
	findNext(): boolean
	findPrevious(): boolean
	replaceNext(): boolean
	replaceAll(): boolean
	setSearchQuery(query: SearchQuery): void
	runVim(command: string, confirm: (prompt: string) => boolean): VimResult | { error: string }
	hasSelection(): boolean
	getSelectionText(): string
	insertText(text: string): void
	deleteSelection(): void
	undo(): boolean
	redo(): boolean
	countSearch(command: string): number
}

const props = defineProps<{
	modelValue: string
	kind: FileKind
}>()

const emit = defineEmits<{
	'update:modelValue': [value: string]
}>()

const host = ref<HTMLElement | null>(null)
const languageCompartment = new Compartment()
const lineNumbersCompartment = new Compartment()
const wrapCompartment = new Compartment()
const themeCompartment = new Compartment()
const rulerCompartment = new Compartment()
const vimCompartment = new Compartment()
let view: EditorView | null = null

function buildRuler(): Extension {
	const columns = preferences.rulerEnabled ? parseRulerColumns(preferences.rulerColumns) : []
	return rulerExtension(columns)
}

function buildTheme() {
	return EditorView.theme({
		'&': {
			height: '100%',
			backgroundColor: 'transparent',
			color: 'var(--color-main-text)',
			fontSize: `${(preferences.zoom / 100) * 14}px`,
			cursor: 'text',
		},
		'.cm-scroller': {
			fontFamily: preferences.fontFamily,
			lineHeight: '1.7',
		},
		'.cm-content': {
			fontFamily: preferences.fontFamily,
			caretColor: 'var(--typad-accent-deep)',
			padding: '10px 0',
			cursor: 'text',
		},
		'.cm-line': {
			padding: '0 12px 0 6px',
		},
		'.cm-gutters': {
			backgroundColor: 'color-mix(in srgb, var(--color-main-background) 90%, var(--color-main-text) 10%)',
			border: 'none',
			color: 'var(--color-text-maxcontrast)',
		},
		'.cm-activeLine': {
			backgroundColor: 'var(--typad-accent-hover)',
		},
		'.cm-activeLineGutter': {
			backgroundColor: 'transparent',
			color: 'var(--typad-accent)',
		},
		'.cm-selectionBackground': {
			backgroundColor: 'color-mix(in srgb, var(--color-primary-element, var(--color-primary, #5c7c99)) 55%, transparent)',
		},
		'.cm-cursor': {
			borderLeftColor: 'var(--typad-accent-deep)',
		},
		'.cm-focused': {
			outline: 'none',
		},
		'.cm-placeholder': {
			color: 'var(--color-text-maxcontrast)',
		},
		'.cm-panels': {
			backgroundColor: 'var(--color-main-background)',
			color: 'var(--color-main-text)',
			borderColor: 'var(--color-border)',
		},
		'.cm-panel': {
			backgroundColor: 'var(--color-main-background)',
			color: 'var(--color-main-text)',
		},
		'.cm-textfield': {
			backgroundColor: 'var(--color-main-background)',
			color: 'var(--color-main-text)',
			border: '1px solid var(--color-border)',
		},
		'.cm-button': {
			backgroundImage: 'none',
			backgroundColor: 'var(--color-main-background)',
			color: 'var(--color-main-text)',
			border: '1px solid var(--color-border)',
		},
		'.cm-panel.cm-search label': {
			color: 'var(--color-main-text)',
		},
		'.cm-panel.cm-search [name=close]': {
			color: 'var(--color-main-text)',
		},
		'.cm-searchMatch': {
			backgroundColor: 'var(--typad-accent-muted)',
		},
		'.cm-searchMatch.cm-searchMatch-selected': {
			backgroundColor: 'var(--typad-accent)',
			color: '#ffffff',
		},
	})
}

// Standard CodeMirror setup built manually (without line numbers, which are
// toggled via a compartment) because `codemirror`'s `basicSetup` is a
// non-configurable const in recent versions, not a function.
const baseExtensions = [
	highlightSpecialChars(),
	history(),
	drawSelection(),
	dropCursor(),
	EditorState.allowMultipleSelections.of(true),
	indentOnInput(),
	bracketMatching(),
	highlightActiveLine(),
	highlightSelectionMatches(),
	rectangularSelection(),
	crosshairCursor(),
	search({ top: true }),
	keymap.of([
		...defaultKeymap,
		...historyKeymap,
		indentWithTab,
	]),
]

function buildState(doc: string): EditorState {
	return EditorState.create({
		doc,
		extensions: [
			...baseExtensions,
			lineNumbersCompartment.of(preferences.lineNumbers ? lineNumbers() : []),
			wrapCompartment.of(preferences.wordWrap ? EditorView.lineWrapping : []),
			languageCompartment.of(getLanguage(props.kind) ?? []),
			themeCompartment.of(buildTheme()),
			rulerCompartment.of(buildRuler()),
			vimCompartment.of(preferences.vimMode ? buildVimExtension() : []),
			syntaxHighlighting(editorHighlightStyle),
			placeholder('Start writing…'),
			scrollPastEnd(),
			EditorView.updateListener.of((update) => {
				if (update.docChanged) {
					emit('update:modelValue', update.state.doc.toString())
				}
			}),
		],
	})
}

onMounted(() => {
	if (!host.value) {
		return
	}
	view = new EditorView({
		parent: host.value,
		state: buildState(props.modelValue),
	})
})

watch(() => props.kind, (kind) => {
	view?.dispatch({ effects: languageCompartment.reconfigure(getLanguage(kind) ?? []) })
})

watch(() => preferences.lineNumbers, (value) => {
	view?.dispatch({ effects: lineNumbersCompartment.reconfigure(value ? lineNumbers() : []) })
})

watch(() => preferences.wordWrap, (value) => {
	view?.dispatch({ effects: wrapCompartment.reconfigure(value ? EditorView.lineWrapping : []) })
})

watch([() => preferences.zoom, () => preferences.fontFamily], () => {
	view?.dispatch({ effects: themeCompartment.reconfigure(buildTheme()) })
})

watch([() => preferences.rulerEnabled, () => preferences.rulerColumns], () => {
	view?.dispatch({ effects: rulerCompartment.reconfigure(buildRuler()) })
})

watch(() => preferences.vimMode, (enabled) => {
	if (!enabled) {
		vimMode.value = 'normal'
	}
	view?.dispatch({ effects: vimCompartment.reconfigure(enabled ? buildVimExtension() : []) })
})

watch(() => props.modelValue, (value) => {
	if (view && value !== view.state.doc.toString()) {
		view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } })
	}
})

onBeforeUnmount(() => {
	view?.destroy()
	view = null
})

function focus(): void {
	view?.focus()
}

function wrap(before: string, after: string, placeholder: string): void {
	if (!view) {
		return
	}
	const selection = view.state.selection.main
	const selected = view.state.sliceDoc(selection.from, selection.to)
	const inner = selected || placeholder
	view.dispatch({
		changes: { from: selection.from, to: selection.to, insert: `${before}${inner}${after}` },
		selection: { anchor: selection.from + before.length, head: selection.from + before.length + inner.length },
	})
	view.focus()
}

function lineStart(prefix: string, placeholder: string): void {
	if (!view) {
		return
	}
	const { state } = view
	const line = state.doc.lineAt(state.selection.main.head)
	const existing = state.sliceDoc(line.from, line.to)
	const insertText = existing.trim() === '' ? `${prefix}${placeholder}` : `${prefix}${existing}`
	view.dispatch({
		changes: { from: line.from, to: line.to, insert: insertText },
		selection: { anchor: line.from + prefix.length, head: line.from + insertText.length },
	})
	view.focus()
}

function goToLine(line: number): void {
	if (!view) {
		return
	}
	const doc = view.state.doc
	const target = Math.max(1, Math.min(line, doc.lines))
	const pos = doc.line(target).from
	view.dispatch({ selection: { anchor: pos }, effects: EditorView.scrollIntoView(pos, { y: 'center' }) })
	view.focus()
}

function setQuery(query: SearchQuery): void {
	view?.dispatch({ effects: setSearchQuery.of(query) })
}

function searchFindNext(): boolean {
	if (!view || !getSearchQuery(view.state).valid) {
		return false
	}
	return findNext(view)
}

function searchFindPrevious(): boolean {
	if (!view || !getSearchQuery(view.state).valid) {
		return false
	}
	return findPrevious(view)
}

function searchReplaceNext(): boolean {
	if (!view || !getSearchQuery(view.state).valid) {
		return false
	}
	return replaceNext(view)
}

function searchReplaceAll(): boolean {
	if (!view || !getSearchQuery(view.state).valid) {
		return false
	}
	return replaceAll(view)
}

function runVim(command: string, confirm: (prompt: string) => boolean): VimResult | { error: string } {
	if (!view) {
		return { error: 'Editor not ready' }
	}
	return runVimCommand(view, command, confirm)
}

function hasSelection(): boolean {
	if (!view) {
		return false
	}
	return !view.state.selection.main.empty
}

function getSelectionText(): string {
	if (!view) {
		return ''
	}
	const selection = view.state.selection.main
	return view.state.sliceDoc(selection.from, selection.to)
}

function insertText(text: string): void {
	if (!view) {
		return
	}
	const head = view.state.selection.main.head
	view.dispatch({
		changes: { from: head, to: head, insert: text },
		selection: { anchor: head + text.length },
	})
}

function deleteSelection(): void {
	if (!view) {
		return
	}
	const selection = view.state.selection.main
	if (selection.empty) {
		return
	}
	view.dispatch({ changes: { from: selection.from, to: selection.to } })
}

function undo(): boolean {
	return view ? undoCommand(view) : false
}

function redo(): boolean {
	return view ? redoCommand(view) : false
}

function countSearch(command: string): number {
	return view ? countVimMatches(view, command) : 0
}

defineExpose({
	focus,
	wrap,
	lineStart,
	goToLine,
	findNext: searchFindNext,
	findPrevious: searchFindPrevious,
	replaceNext: searchReplaceNext,
	replaceAll: searchReplaceAll,
	setSearchQuery: setQuery,
	runVim,
	hasSelection,
	getSelectionText,
	insertText,
	deleteSelection,
	undo,
	redo,
	countSearch,
})
</script>

<template>
	<div ref="host" class="typad-editor" />
</template>

<style scoped>
.typad-editor {
	height: 100%;
	overflow: hidden;
}

.typad-editor :deep(.cm-editor),
.typad-editor :deep(.cm-scroller),
.typad-editor :deep(.cm-content) {
	cursor: text !important;
}

.typad-editor :deep(.cm-gutters) {
	border: none !important;
	background-color: color-mix(in srgb, var(--color-main-background) 90%, var(--color-main-text) 10%);
}

.typad-editor :deep(.cm-selectionBackground) {
	background-color: color-mix(in srgb, var(--color-primary-element, var(--color-primary, #5c7c99)) 55%, transparent) !important;
}

.typad-editor :deep(.cm-content)::selection,
.typad-editor :deep(.cm-content) ::selection {
	background: color-mix(in srgb, var(--color-primary-element, var(--color-primary, #5c7c99)) 55%, transparent) !important;
	color: #ffffff !important;
}
</style>
