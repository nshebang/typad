<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import NcAppContent from '@nextcloud/vue/components/NcAppContent'
import NcContent from '@nextcloud/vue/components/NcContent'
import { FilePickerClosed, FilePickerType, getFilePickerBuilder, showError } from '@nextcloud/dialogs'
import { getClient, getRootPath } from '@nextcloud/files/dav'
import AppIcon from './editor/AppIcon.vue'
import BibEditor from './editor/BibEditor.vue'
import BottomBar from './editor/BottomBar.vue'
import ConsolePanel from './editor/ConsolePanel.vue'
import Editor, { type EditorHandle } from './editor/Editor.vue'
import SearchPanel from './editor/SearchPanel.vue'
import CommandPalette, { type CommandActions } from './editor/CommandPalette.vue'
import VimSearchPanel from './editor/VimSearchPanel.vue'
import SaveAsDialog from './editor/SaveAsDialog.vue'
import CitationModal from './editor/CitationModal.vue'
import { closeCommandPalette, commandPaletteOpen, openCommandPalette, setOpenCommandPaletteHandler } from './editor/vim'
import FileSearch from './editor/FileSearch.vue'
import FormattingBar, { type LineInsert, type WrapInsert } from './editor/FormattingBar.vue'
import Preview from './editor/Preview.vue'
import Settings from './editor/Settings.vue'
import TopBar from './editor/TopBar.vue'
import { icons } from './editor/icons'
import { detectKind } from './editor/fileTypes'
import { activeTab, closeTab, isDirty, markTabSaveError, markTabSaved, markTabSaving, openTab, updateTabContent, type EditorTab } from './editor/tabs'
import { initPreferences, preferences } from './editor/useEditorStore'
import { compileTypstToPdf } from './editor/typst'
import { readProjectFiles } from './editor/projectFiles'

const editorRef = ref<EditorHandle | null>(null)

const previewVisible = ref(true)
const settingsOpen = ref(false)
const fileSearchOpen = ref(false)
const searchOpen = ref(false)
const saveAsOpen = ref(false)
const saveAsPath = ref('')
const vimSearchOpen = ref(false)
const vimSearchCommand = ref('')
const citeOpen = ref(false)
const zen = ref(false)
const consoleOpen = ref(false)
const consoleMessages = ref('')
const compiling = ref(false)

let autosaveTimer: number | undefined

const canPreview = computed(() => {
	const kind = activeTab.value?.kind
	return kind === 'typ' || kind === 'bib' || kind === 'markdown'
})

const canExport = computed(() => activeTab.value?.kind === 'typ')

const currentDirectory = computed(() => {
	const path = activeTab.value?.path ?? ''
	const idx = path.lastIndexOf('/')
	return idx > 0 ? path.slice(0, idx) : '/'
})

const status = computed(() => {
	const tab = activeTab.value
	if (!tab) { return 'No file open' }
	if (tab.saveState === 'saving') { return 'Saving…' }
	if (tab.saveState === 'error') { return 'Save failed' }
	if (compiling.value) { return 'Compiling…' }
	if (isDirty(tab)) { return 'Unsaved changes' }
	return 'Saved'
})

const statusKind = computed(() => {
	const tab = activeTab.value
	if (!tab) { return 'idle' }
	if (tab.saveState === 'error') { return 'error' }
	if (tab.saveState === 'saving' || compiling.value) { return 'saving' }
	return 'saved'
})

function messageOf(error: unknown): string {
	return error instanceof Error ? error.message : String(error)
}

function davPath(path: string): string {
	const root = getRootPath().replace(/\/+$/, '')
	const clean = path.startsWith('/') ? path : `/${path}`
	return `${root}${clean}`
}

function downloadBlob(blob: Blob, name: string): void {
	const url = URL.createObjectURL(blob)
	const anchor = document.createElement('a')
	anchor.href = url
	anchor.download = name
	document.body.appendChild(anchor)
	anchor.click()
	anchor.remove()
	URL.revokeObjectURL(url)
}

async function openPath(path: string): Promise<void> {
	try {
		const result = await getClient().getFileContents(davPath(path), { format: 'text' })
		const text = typeof result === 'string' ? result : String(result)
		openTab(path, text)
		previewVisible.value = canPreview.value
		await nextTick()
		editorRef.value?.focus()
	} catch (error) {
		console.error('[typad] open failed:', error)
		showError(`Could not open "${path}". ${messageOf(error)}`)
	}
}

async function openPicker(): Promise<void> {
	try {
		const picker = getFilePickerBuilder('Open a file')
			.setType(FilePickerType.Choose)
			.allowDirectories(false)
			.build()
		const path = await picker.pick()
		if (!path) { return }
		await openPath(path)
	} catch (error) {
		if (error instanceof FilePickerClosed) { return }
		showError(`Could not open the file picker. ${messageOf(error)}`)
	}
}

async function save(): Promise<void> {
	const tab = activeTab.value
	if (!tab || tab.saveState === 'saving') { return }
	markTabSaving(tab.id)
	try {
		await getClient().putFileContents(davPath(tab.path), tab.content)
		markTabSaved(tab.id)
	} catch (error) {
		markTabSaveError(tab.id, messageOf(error))
	}
}

function saveAs(): void {
	const tab = activeTab.value
	if (!tab) { return }
	saveAsPath.value = `${currentDirectory.value}/${tab.name}`
	saveAsOpen.value = true
}

async function doSaveAs(name: string): Promise<void> {
	const tab = activeTab.value
	if (!tab) { return }
	const path = name.startsWith('/') ? name : `${currentDirectory.value}/${name}`
	try {
		await getClient().putFileContents(davPath(path), tab.content)
		tab.path = path
		tab.name = path.split('/').pop() ?? path
		tab.savedContent = tab.content
		tab.saveState = 'saved'
		tab.kind = detectKind(path)
		saveAsOpen.value = false
	} catch (error) {
		showError(`Could not save "${path}". ${messageOf(error)}`)
	}
}

function openVimSearch(command: string): void {
	vimSearchCommand.value = command
	vimSearchOpen.value = true
}

function insertCitation(text: string): void {
	editorRef.value?.insertText(text)
	editorRef.value?.focus()
}

function download(): void {
	const tab = activeTab.value
	if (!tab) { return }
	downloadBlob(new Blob([tab.content], { type: 'text/plain' }), tab.name)
}

function pdfBasename(tab: EditorTab): string {
	return `${tab.name.replace(/\.(typ|bib|md|markdown)$/i, '')}.pdf`
}

async function compileAndDownload(name: string): Promise<void> {
	const tab = activeTab.value
	if (!tab) { return }
	compiling.value = true
	try {
		const files = await readProjectFiles(currentDirectory.value, tab.name)
		const pdf = await compileTypstToPdf(tab.content, files)
		downloadBlob(new Blob([pdf as BlobPart], { type: 'application/pdf' }), name)
	} catch (error) {
		onCompileError(messageOf(error))
	} finally {
		compiling.value = false
	}
}

async function compileAndSave(name: string): Promise<void> {
	const tab = activeTab.value
	if (!tab) { return }
	compiling.value = true
	try {
		const files = await readProjectFiles(currentDirectory.value, tab.name)
		const pdf = await compileTypstToPdf(tab.content, files)
		const path = name.startsWith('/') ? name : `${currentDirectory.value}/${name}`
		await getClient().putFileContents(davPath(path), pdf as unknown as Blob)
	} catch (error) {
		onCompileError(messageOf(error))
	} finally {
		compiling.value = false
	}
}

async function exportPdf(): Promise<void> {
	const tab = activeTab.value
	if (!tab || tab.kind !== 'typ') { return }
	await compileAndDownload(pdfBasename(tab))
}

async function exportPdfAs(): Promise<void> {
	const tab = activeTab.value
	if (!tab || tab.kind !== 'typ') { return }
	const name = window.prompt('PDF filename:', pdfBasename(tab))
	if (!name) { return }
	await compileAndDownload(name.endsWith('.pdf') ? name : `${name}.pdf`)
}

async function exportAsBasename(): Promise<void> {
	const tab = activeTab.value
	if (!tab || tab.kind !== 'typ') { return }
	await compileAndSave(pdfBasename(tab))
}

function onCompileError(message: string): void {
	consoleMessages.value = message
}

function clearCompileError(): void {
	consoleMessages.value = ''
}

function togglePreview(): void {
	previewVisible.value = !previewVisible.value
}

function toggleZen(): void {
	zen.value = !zen.value
	if (zen.value) {
		void document.documentElement.requestFullscreen?.()
	} else if (document.fullscreenElement) {
		void document.exitFullscreen()
	}
}

function resetZoom(): void {
	preferences.zoom = 100
}

function zoomBy(delta: number): void {
	preferences.zoom = Math.min(200, Math.max(60, preferences.zoom + delta))
}

function updateContent(content: string): void {
	const tab = activeTab.value
	if (tab) { updateTabContent(tab.id, content) }
}

function onInsert(spec: WrapInsert | LineInsert): void {
	if (spec.kind === 'wrap') {
		editorRef.value?.wrap(spec.before, spec.after, spec.placeholder)
	} else {
		editorRef.value?.lineStart(spec.prefix, spec.placeholder)
	}
}

function openFileSearch(): void {
	fileSearchOpen.value = true
}

function openFromSearch(path: string): void {
	fileSearchOpen.value = false
	void openPath(path)
}

function gotoLine(line: number): void {
	fileSearchOpen.value = false
	editorRef.value?.goToLine(line)
}

function closeActiveTab(): void {
	const tab = activeTab.value
	if (tab) { closeTab(tab.id) }
}

const commandActions: CommandActions = {
	closeTab: closeActiveTab,
	save,
	saveAndClose: () => { void save().then(closeActiveTab) },
	openPath: (path: string) => {
		if (path.startsWith('/')) {
			void openPath(path)
		} else {
			void openPath(`${currentDirectory.value}/${path}`)
		}
	},
	openFilePicker: openPicker,
	openFileSearch,
	exportPdf,
	togglePreview,
	openSettings: () => { settingsOpen.value = true },
	gotoLine,
	undo: () => { editorRef.value?.undo() },
	redo: () => { editorRef.value?.redo() },
}

function handleVimClipboard(event: KeyboardEvent, key: string): void {
	if (key === 'c' || key === 'x') {
		if (!editorRef.value?.hasSelection()) {
			return
		}
		event.preventDefault()
		event.stopPropagation()
		const text = editorRef.value.getSelectionText()
		if (navigator.clipboard) {
			void navigator.clipboard.writeText(text)
		}
		if (key === 'x') {
			editorRef.value.deleteSelection()
		}
		return
	}
	event.preventDefault()
	event.stopPropagation()
	if (navigator.clipboard) {
		void navigator.clipboard.readText()
			.then((text) => { if (text) { editorRef.value?.insertText(text) } })
			.catch(() => {})
	}
}

function onKeydown(event: KeyboardEvent): void {
	const target = event.target as HTMLElement
	const isFormField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
	const inEditor = target && target.closest('.cm-editor') !== null
	if (event.key === 'Escape') {
		settingsOpen.value = false
		fileSearchOpen.value = false
		searchOpen.value = false
		saveAsOpen.value = false
		vimSearchOpen.value = false
		citeOpen.value = false
		closeCommandPalette()
		return
	}
	// Only skip the shortcuts when typing in a real form field (Settings,
	// search), not in the CodeMirror editor itself.
	if (isFormField && !inEditor) { return }

	const mod = event.ctrlKey || event.metaKey
	const key = event.key.toLowerCase()

	// In vim mode, keep the OS clipboard (Ctrl+C/V/X) working inside the editor.
	if (preferences.vimMode && inEditor && mod && !event.altKey && !event.shiftKey && (key === 'c' || key === 'v' || key === 'x')) {
		handleVimClipboard(event, key)
		return
	}

	// In vim mode, Ctrl+<key> shortcuts are replaced by `:` commands. Ctrl+P
	// (file search) and zoom stay available.
	if (preferences.vimMode && mod && key !== 'p' && key !== '+' && key !== '=' && key !== '-' && key !== '0') {
		return
	}

	if (mod && key === 's') { event.preventDefault(); event.shiftKey ? void saveAs() : void save() }
	else if (mod && key === 'o') { event.preventDefault(); void openPicker() }
	else if (mod && key === 'p') { event.preventDefault(); openFileSearch() }
	else if (mod && key === 'f') { event.preventDefault(); searchOpen.value = true }
	else if (mod && key === ',') { event.preventDefault(); settingsOpen.value = true }
	else if (mod && key === 'e') { event.preventDefault(); event.shiftKey ? void exportPdfAs() : void exportPdf() }
	else if (mod && key === 't') { event.preventDefault(); togglePreview() }
	else if (mod && key === 'w') { event.preventDefault(); closeActiveTab() }
	else if (mod && key === 'enter') { event.preventDefault(); void exportPdf() }
	else if (event.altKey && key === 'z') { event.preventDefault(); preferences.wordWrap = !preferences.wordWrap }
	else if (event.altKey && key === 'n') { event.preventDefault(); preferences.lineNumbers = !preferences.lineNumbers }
	else if (mod && (key === '+' || key === '=')) { event.preventDefault(); zoomBy(10) }
	else if (mod && key === '-') { event.preventDefault(); zoomBy(-10) }
	else if (mod && key === '0') { event.preventDefault(); resetZoom() }
}

watch(() => activeTab.value?.content, () => {
	if (!preferences.autosave) { return }
	window.clearTimeout(autosaveTimer)
	autosaveTimer = window.setTimeout(() => {
		const tab = activeTab.value
		if (tab && isDirty(tab) && tab.saveState !== 'saving') { void save() }
	}, 1500)
})

watch(commandPaletteOpen, (open) => {
	if (!open) {
		void nextTick(() => editorRef.value?.focus())
	}
})

watch(vimSearchOpen, (open) => {
	if (!open) {
		void nextTick(() => editorRef.value?.focus())
	}
})

onMounted(() => {
	initPreferences()
	window.addEventListener('keydown', onKeydown, true)
	setOpenCommandPaletteHandler(() => { openCommandPalette() })
	const initialPath = new URLSearchParams(window.location.search).get('file')
		?? new URLSearchParams(window.location.search).get('path')
		?? ''
	if (initialPath) { void openPath(initialPath) }
})

onBeforeUnmount(() => {
	window.removeEventListener('keydown', onKeydown, true)
	setOpenCommandPaletteHandler(null)
	window.clearTimeout(autosaveTimer)
})
</script>

<template>
	<NcContent app-name="typad">
		<NcAppContent class="typad-content">
			<div class="typad" :class="{ 'typad--zen': zen }">
				<div v-if="!activeTab" class="typad__empty">
					<div class="empty">
						<div class="empty__icon">
							<AppIcon :icon="icons.folder" :size="40" />
						</div>
						<h1 class="empty__title">Write in Typst</h1>
						<p class="empty__text">
							Open a <code>.typ</code>, <code>.bib</code> or other text file from your Nextcloud files.
							Documents compile privately on your own server.
						</p>
						<button class="empty__action" type="button" @click="openPicker">
							<AppIcon :icon="icons.folder" />
							Open a file
						</button>
					</div>
				</div>

				<template v-else>
					<TopBar
						v-if="!zen"
						:can-preview="canPreview"
						:preview-visible="previewVisible"
						@toggle-preview="togglePreview"
						@open-settings="settingsOpen = true"
						@open="openPicker"
						@save="save"
						@save-as="saveAs"
						@download="download"
						@export-as="exportAsBasename"
						@export-to="exportPdfAs"
						@export-download="exportPdf"
						@reset-zoom="resetZoom"
						@settings="settingsOpen = true" />

					<FormattingBar v-if="!zen && activeTab.kind === 'typ'" @insert="onInsert" @cite="citeOpen = true" />

					<div class="typad__main">
						<div class="typad__source">
							<Editor
								:key="activeTab.id"
								ref="editorRef"
								:model-value="activeTab.content"
								:kind="activeTab.kind"
								@update:model-value="updateContent" />
							<SearchPanel
								v-if="searchOpen"
								:editor="editorRef"
								:regex-mode="preferences.regexpSearch"
								@close="searchOpen = false" />
						</div>

						<template v-if="previewVisible">
							<BibEditor
								v-if="activeTab.kind === 'bib'"
								:model-value="activeTab.content"
								@update:model-value="updateContent" />
							<Preview
								v-else-if="activeTab.kind !== 'other'"
								:source="activeTab.content"
								:kind="activeTab.kind"
								:visible="true"
								:directory="currentDirectory"
								:main-name="activeTab.name"
								@error="onCompileError"
								@clear="clearCompileError" />
						</template>
					</div>

					<ConsolePanel
						v-if="consoleOpen"
						:messages="consoleMessages"
						@close="consoleOpen = false"
						@clear="consoleMessages = ''" />

					<BottomBar
						:status="status"
						:status-kind="statusKind"
						:console-open="consoleOpen"
						:has-errors="consoleMessages !== ''"
						:zen="zen"
						@toggle-console="consoleOpen = !consoleOpen"
						@toggle-zen="toggleZen" />
				</template>

				<Settings v-if="settingsOpen" @close="settingsOpen = false" />
				<FileSearch
					v-if="fileSearchOpen"
					:directory="currentDirectory"
					@open="openFromSearch"
					@goto-line="gotoLine"
					@close="fileSearchOpen = false" />
				<CommandPalette
					v-if="commandPaletteOpen"
					:editor="editorRef"
					:actions="commandActions"
					:directory="currentDirectory"
					:can-export="canExport"
					@vim-search="openVimSearch"
					@close="closeCommandPalette" />
				<VimSearchPanel
					v-if="vimSearchOpen"
					:editor="editorRef"
					:initial-command="vimSearchCommand"
					@close="vimSearchOpen = false" />
				<SaveAsDialog
					v-if="saveAsOpen"
					:initial-path="saveAsPath"
					@save="doSaveAs"
					@close="saveAsOpen = false" />
				<CitationModal
					v-if="citeOpen"
					:source="activeTab.content"
					:directory="currentDirectory"
					@insert="insertCitation"
					@close="citeOpen = false" />
			</div>
		</NcAppContent>
	</NcContent>
</template>

<style>
:root {
	--typad-accent: #5c7c99;
	--typad-accent-deep: #455d73;
	--typad-accent-soft: rgba(92, 124, 153, 0.45);
	--typad-accent-hover: rgba(92, 124, 153, 0.08);
	--typad-accent-muted: rgba(92, 124, 153, 0.3);
	--typad-accent-border: rgba(92, 124, 153, 0.35);
	--typad-error: #e9322d;
}

::selection {
	background: color-mix(in srgb, var(--color-primary-element, var(--color-primary, #5c7c99)) 55%, transparent) !important;
	color: #ffffff !important;
}

/* Force the text (I-beam) cursor over the editor. */
#typad .cm-editor,
#typad .cm-editor .cm-scroller,
#typad .cm-editor .cm-content,
#typad .cm-editor .cm-line {
	cursor: text !important;
}

#typad .cm-gutters {
	cursor: default !important;
}

/* Smooth blinking caret. */
@keyframes typad-caret-blink {
	0%, 100% { opacity: 1; }
	50% { opacity: 0; }
}

#typad .cm-focused .cm-cursor {
	animation: typad-caret-blink 1.2s ease-in-out infinite !important;
}

/* Gentle transitions on interactive elements. */
#typad button {
	transition: background-color 0.15s ease, color 0.15s ease, opacity 0.15s ease;
}

/* Instant tooltip (appended to body by the v-tooltip directive). */
.typad-tooltip {
	position: fixed;
	z-index: 10000;
	padding: 4px 8px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	border: 1px solid var(--color-border);
	border-radius: 4px;
	font-size: 12px;
	pointer-events: none;
	transform: translate(-50%, -100%);
	white-space: nowrap;
	box-shadow: var(--color-box-shadow);
}

/* Smooth appearance for CodeMirror panels (e.g. the Ctrl+F search box). */
#typad .cm-panels {
	animation: typad-panel-in 0.16s ease;
}

@keyframes typad-panel-in {
	from { opacity: 0; transform: translateY(-4px); }
	to { opacity: 1; transform: translateY(0); }
}

#typad {
	height: 100%;
}
</style>

<style scoped>
.typad-content {
	height: 100%;
	padding: 0;
}

.typad {
	position: relative;
	display: flex;
	flex-direction: column;
	height: 100%;
	min-height: 0;
	background: var(--color-main-background);
	color: var(--color-main-text);
}

.typad__main {
	flex: 1 1 auto;
	min-height: 0;
	display: flex;
}

.typad__source {
	flex: 1 1 50%;
	min-width: 0;
	position: relative;
	overflow: hidden;
}

.typad__empty {
	flex: 1 1 auto;
	min-height: 60vh;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 24px;
}

.empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 8px;
	max-width: 420px;
	text-align: center;
}

.empty__icon {
	color: var(--typad-accent);
}

.empty__title {
	margin: 0;
	font-size: 20px;
	font-weight: 600;
}

.empty__text {
	margin: 0;
	color: var(--color-text-maxcontrast);
	line-height: 1.5;
}

.empty__action {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	margin-top: 12px;
	padding: 8px 16px;
	border: none;
	border-radius: 8px;
	background: var(--typad-accent-soft);
	color: var(--typad-accent-deep);
	font-size: 14px;
	cursor: pointer;
}

.empty__action:hover {
	background: var(--typad-accent-hover);
}

.empty__action:focus-visible {
	outline: 2px solid var(--typad-accent-muted);
	outline-offset: 2px;
}
</style>
