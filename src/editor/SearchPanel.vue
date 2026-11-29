<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { SearchQuery } from '@codemirror/search'
import AppIcon from './AppIcon.vue'
import { icons } from './icons'
import type { EditorHandle } from './Editor.vue'

const props = defineProps<{
	editor: EditorHandle | null
	regexMode: boolean
}>()

const emit = defineEmits<{
	close: []
}>()

// Normal mode.
const find = ref('')
const replace = ref('')
const caseSensitive = ref(false)
const wholeWord = ref(false)
const status = ref('')
const findInput = ref<HTMLInputElement | null>(null)
const replaceInput = ref<HTMLInputElement | null>(null)

// Vim/regex mode.
const vimCommand = ref('')
const vimStatus = ref('')
const vimInput = ref<HTMLInputElement | null>(null)

function currentQuery(): SearchQuery {
	return new SearchQuery({
		search: find.value,
		replace: replace.value,
		caseSensitive: caseSensitive.value,
		wholeWord: wholeWord.value,
	})
}

function applyQuery(): void {
	props.editor?.setSearchQuery(currentQuery())
}

function next(): void {
	if (!find.value) {
		return
	}
	applyQuery()
	status.value = props.editor?.findNext() ? '' : 'No matches'
}

function previous(): void {
	if (!find.value) {
		return
	}
	applyQuery()
	status.value = props.editor?.findPrevious() ? '' : 'No matches'
}

function doReplace(): void {
	if (!find.value) {
		return
	}
	applyQuery()
	status.value = props.editor?.replaceNext() ? '' : 'No matches'
}

function doReplaceAll(): void {
	if (!find.value) {
		return
	}
	applyQuery()
	status.value = props.editor?.replaceAll() ? '' : 'No matches'
}

function runVim(): void {
	if (!props.editor || !vimCommand.value.trim()) {
		return
	}
	const result = props.editor.runVim(vimCommand.value, (prompt) => window.confirm(prompt))
	vimStatus.value = 'error' in result ? result.error : result.message
}

function onFindKeydown(event: KeyboardEvent): void {
	if (event.key === 'Enter') {
		event.preventDefault()
		if (event.shiftKey) {
			previous()
		} else {
			next()
		}
	} else if (event.key === 'Escape') {
		emit('close')
	}
}

function onReplaceKeydown(event: KeyboardEvent): void {
	if (event.key === 'Enter') {
		event.preventDefault()
		doReplace()
	} else if (event.key === 'Escape') {
		emit('close')
	}
}

function onVimKeydown(event: KeyboardEvent): void {
	if (event.key === 'Enter') {
		event.preventDefault()
		runVim()
	} else if (event.key === 'Escape') {
		emit('close')
	}
}

watch(find, () => {
	applyQuery()
	if (status.value) {
		status.value = ''
	}
})

onMounted(() => {
	void nextTick(() => {
		if (props.regexMode) {
			vimInput.value?.focus()
		} else {
			findInput.value?.focus()
		}
	})
})
</script>

<template>
	<div class="search" role="search">
		<!-- Vim / regex mode: a single command field. -->
		<div v-if="regexMode" class="search__row">
			<span class="search__lead">
				<AppIcon :icon="icons.search" :size="14" />
			</span>
			<input
				ref="vimInput"
				v-model="vimCommand"
				class="search__input"
				placeholder="Find &amp; replace (Regex mode on)"
				aria-label="Find and replace command"
				spellcheck="false"
				@keydown="onVimKeydown" />
			<button class="search__action" v-tooltip="'Close (Esc)'" aria-label="Close search" @click="emit('close')">
				<AppIcon :icon="icons.close" :size="14" />
			</button>
		</div>

		<template v-else>
			<div class="search__row">
				<span class="search__lead">
					<AppIcon :icon="icons.search" :size="14" />
				</span>
				<input
					ref="findInput"
					v-model="find"
					class="search__input"
					placeholder="Find"
					aria-label="Find"
					spellcheck="false"
					@keydown="onFindKeydown" />
				<button
					class="search__action"
					v-tooltip="'Next match (Enter)'"
					aria-label="Next match"
					@mousedown.prevent
					@click="next">
					<AppIcon :icon="icons.arrowUp" :size="14" />
				</button>
				<button
					class="search__action"
					v-tooltip="'Previous match (Shift+Enter)'"
					aria-label="Previous match"
					@mousedown.prevent
					@click="previous">
					<AppIcon :icon="icons.arrowDown" :size="14" />
				</button>
				<button class="search__action" v-tooltip="'Close (Esc)'" aria-label="Close search" @mousedown.prevent @click="emit('close')">
					<AppIcon :icon="icons.close" :size="14" />
				</button>
			</div>

			<div class="search__row">
				<input
					ref="replaceInput"
					v-model="replace"
					class="search__input"
					placeholder="Replace"
					aria-label="Replace"
					spellcheck="false"
					@keydown="onReplaceKeydown" />
				<label class="scheck">
					<input v-model="caseSensitive" type="checkbox" />
					<span class="scheck__box" />
					<span>Match case</span>
				</label>
				<label class="scheck">
					<input v-model="wholeWord" type="checkbox" />
					<span class="scheck__box" />
					<span>Whole word</span>
				</label>
				<button class="search__btn" @mousedown.prevent @click="doReplace">Replace</button>
				<button class="search__btn" @mousedown.prevent @click="doReplaceAll">All</button>
			</div>
		</template>

		<div v-if="!regexMode && status" class="search__status">{{ status }}</div>
		<div v-else-if="regexMode && vimStatus" class="search__status">{{ vimStatus }}</div>
	</div>
</template>

<style scoped>
.search {
	position: absolute;
	top: 8px;
	left: 8px;
	right: 8px;
	z-index: 30;
	display: flex;
	flex-direction: column;
	gap: 4px;
	padding: 6px;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: 8px;
	box-shadow: var(--color-box-shadow);
	animation: typad-search-in 0.16s ease;
}

.search__row {
	display: flex;
	align-items: center;
	gap: 4px;
}

.search__lead {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 20px;
	flex: 0 0 auto;
	color: var(--color-text-maxcontrast);
}

.search__input {
	flex: 1 1 auto;
	min-width: 0;
	padding: 4px 8px;
	border: 1px solid var(--color-border);
	border-radius: 5px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 13px;
	outline: none;
}

.search__input:focus-visible {
	border-color: var(--typad-accent);
}

.search__action {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 24px;
	height: 24px;
	flex: 0 0 auto;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
	transition: background-color 0.15s ease;
}

.search__action:hover {
	background: var(--typad-accent-hover);
}

.search__btn {
	padding: 4px 10px;
	border: none;
	border-radius: 5px;
	background: var(--typad-accent-soft);
	color: var(--typad-accent-deep);
	font-size: 12px;
	cursor: pointer;
	transition: background-color 0.15s ease;
}

.search__btn:hover {
	background: var(--typad-accent-hover);
}

.search__status {
	padding: 0 4px;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

.scheck {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	cursor: pointer;
	font-size: 12px;
	color: var(--color-main-text);
	user-select: none;
	white-space: nowrap;
}

.scheck input {
	position: absolute;
	opacity: 0;
	width: 0;
	height: 0;
}

.scheck__box {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 14px;
	height: 14px;
	flex: 0 0 auto;
	border: 1px solid var(--color-border);
	border-radius: 4px;
	background: var(--color-main-background);
	transition: background-color 0.15s ease, border-color 0.15s ease;
}

.scheck input:checked + .scheck__box {
	background: var(--typad-accent);
	border-color: var(--typad-accent);
}

.scheck input:checked + .scheck__box::after {
	content: '';
	width: 7px;
	height: 4px;
	border-left: 2px solid #ffffff;
	border-bottom: 2px solid #ffffff;
	transform: rotate(-45deg) translateY(-1px);
}

.scheck input:focus-visible + .scheck__box {
	outline: 2px solid var(--typad-accent-muted);
	outline-offset: 1px;
}

@keyframes typad-search-in {
	from {
		opacity: 0;
		transform: translateY(-6px);
	}
	to {
		opacity: 1;
		transform: translateY(0);
	}
}
</style>
