import { ref } from 'vue'
import { getCM, Vim, vim } from '@replit/codemirror-vim'
import { ViewPlugin, type EditorView } from '@codemirror/view'

/** Current vim mode, published by a view plugin (for the bottom bar). */
export const vimMode = ref<string>('normal')

/** Whether the `:` command palette is open (rendered as COMMAND mode). */
export const commandPaletteOpen = ref(false)

export interface VimModeInfo {
	key: string
	label: string
	color: string
}

/** Vim's own mode colours — palette-independent by design. */
export const VIM_MODES: Record<string, VimModeInfo> = {
	normal: { key: 'normal', label: 'NORMAL', color: '#2e9e5b' },
	insert: { key: 'insert', label: 'INSERT', color: '#1d7fdb' },
	visual: { key: 'visual', label: 'VISUAL', color: '#e0880f' },
	'visual-line': { key: 'visual-line', label: 'VISUAL LINE', color: '#e0880f' },
	'visual-block': { key: 'visual-block', label: 'VISUAL BLOCK', color: '#7b4dd6' },
	replace: { key: 'replace', label: 'REPLACE', color: '#d3453b' },
	command: { key: 'command', label: 'COMMAND', color: '#6a737d' },
}

export function currentVimMode(): VimModeInfo {
	if (commandPaletteOpen.value) {
		return VIM_MODES.command
	}
	return VIM_MODES[vimMode.value] ?? VIM_MODES.normal
}

function normalizeMode(event: { mode: string; subMode?: string }): string {
	if (event.mode === 'visual') {
		if (event.subMode === 'linewise') {
			return 'visual-line'
		}
		if (event.subMode === 'blockwise') {
			return 'visual-block'
		}
		return 'visual'
	}
	return event.mode
}

let openCommandPaletteHandler: (() => void) | null = null

/** Called by App.vue so the `:` key can open the palette. */
export function setOpenCommandPaletteHandler(handler: (() => void) | null): void {
	openCommandPaletteHandler = handler
}

export function openCommandPalette(): void {
	commandPaletteOpen.value = true
}

export function closeCommandPalette(): void {
	commandPaletteOpen.value = false
}

// Replace vim's built-in `:` ex-command line with our palette.
Vim.defineAction('typadOpenCommandPalette', () => {
	openCommandPaletteHandler?.()
})
Vim.mapCommand(':', 'action', 'typadOpenCommandPalette', {}, {})

function vimModePlugin() {
	return ViewPlugin.fromClass(
		class {
			private readonly cm: ReturnType<typeof getCM>
			private readonly onChange = (event: { mode: string; subMode?: string }) => {
				vimMode.value = normalizeMode(event)
			}

			constructor(view: EditorView) {
				this.cm = getCM(view)
				this.cm?.on('vim-mode-change', this.onChange)
			}

			update(): void {}

			destroy(): void {
				this.cm?.off('vim-mode-change', this.onChange)
			}
		},
	)
}

/** Full vim extension stack (keymap + our mode tracker). */
export function buildVimExtension() {
	return [...vim({ status: false }), vimModePlugin()]
}
