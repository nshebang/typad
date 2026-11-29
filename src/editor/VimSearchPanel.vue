<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { SearchQuery } from '@codemirror/search'
import AppIcon from './AppIcon.vue'
import { icons } from './icons'
import { parseVimSearchCommand } from './vimSearch'
import type { EditorHandle } from './Editor.vue'

const props = defineProps<{
	editor: EditorHandle | null
	initialCommand: string
}>()

const emit = defineEmits<{
	close: []
}>()

const command = ref(props.initialCommand)
const count = ref(0)
const status = ref('')
const inputEl = ref<HTMLInputElement | null>(null)

const parsed = computed(() => {
	const result = parseVimSearchCommand(command.value)
	return 'error' in result ? null : result
})

const hasReplacement = computed(() => (parsed.value ? parsed.value.replacement !== '' : false))

function applyHighlight(): void {
	if (!props.editor || !parsed.value) {
		return
	}
	const insensitive = parsed.value.flags.includes('i') && !parsed.value.flags.includes('I')
	props.editor.setSearchQuery(new SearchQuery({
		search: parsed.value.pattern,
		regexp: true,
		caseSensitive: !insensitive,
		replace: parsed.value.replacement,
	}))
}

function refresh(): void {
	const result = parseVimSearchCommand(command.value)
	if ('error' in result) {
		count.value = 0
		status.value = result.error
		return
	}
	applyHighlight()
	count.value = props.editor?.countSearch(command.value) ?? 0
	status.value = ''
}

function doReplace(): void {
	if (!props.editor || !parsed.value) {
		return
	}
	if (!hasReplacement.value) {
		return
	}
	const result = props.editor.runVim(command.value, (prompt) => window.confirm(prompt))
	status.value = 'error' in result ? result.error : result.message
	refresh()
}

function next(): void {
	props.editor?.findNext()
}

function previous(): void {
	props.editor?.findPrevious()
}

function onKeydown(event: KeyboardEvent): void {
	if (event.key === 'Enter') {
		event.preventDefault()
		doReplace()
	} else if (event.key === 'Escape') {
		emit('close')
	}
}

watch(command, () => refresh())

onMounted(() => {
	refresh()
	void nextTick(() => inputEl.value?.focus())
})
</script>

<template>
	<div class="vimsearch-overlay" @click.self="emit('close')">
		<div class="vimsearch" role="dialog" aria-label="Search and replace">
			<div class="vimsearch__input">
				<span class="vimsearch__colon">:</span>
				<input
					ref="inputEl"
					v-model="command"
					placeholder="s/pattern/replacement/flags"
					aria-label="Search and replace command"
					spellcheck="false"
					@keydown="onKeydown" />
			</div>

			<div class="vimsearch__row">
				<span class="vimsearch__count">{{ count }} {{ count === 1 ? 'match' : 'matches' }}</span>
				<span class="vimsearch__spacer" />
				<button class="vimsearch__action" v-tooltip="'Previous match'" aria-label="Previous match" @mousedown.prevent @click="previous">
					<AppIcon :icon="icons.arrowUp" :size="14" />
				</button>
				<button class="vimsearch__action" v-tooltip="'Next match'" aria-label="Next match" @mousedown.prevent @click="next">
					<AppIcon :icon="icons.arrowDown" :size="14" />
				</button>
				<button
					class="vimsearch__btn"
					:disabled="!hasReplacement"
					v-tooltip="hasReplacement ? 'Replace (Enter)' : 'No replacement given'"
					@mousedown.prevent
					@click="doReplace">
					Replace
				</button>
				<button class="vimsearch__action" v-tooltip="'Close (Esc)'" aria-label="Close" @mousedown.prevent @click="emit('close')">
					<AppIcon :icon="icons.close" :size="14" />
				</button>
			</div>

			<div v-if="status" class="vimsearch__status">{{ status }}</div>
		</div>
	</div>
</template>

<style scoped>
.vimsearch-overlay {
	position: fixed;
	inset: 0;
	z-index: 255;
	display: flex;
	align-items: flex-start;
	justify-content: center;
	padding-top: 10vh;
	background: rgba(0, 0, 0, 0.2);
}

.vimsearch {
	width: 560px;
	max-width: 92vw;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: 8px;
	box-shadow: var(--color-box-shadow);
	overflow: hidden;
	animation: typad-vimsearch-in 0.14s ease;
}

.vimsearch__input {
	display: flex;
	align-items: center;
	gap: 6px;
	padding: 12px 14px;
	border-bottom: none;
}

.vimsearch__colon {
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	font-size: 15px;
	color: var(--typad-accent);
}

.vimsearch__input input {
	flex: 1 1 auto;
	border: none;
	background: transparent;
	color: var(--color-main-text);
	font-size: 15px;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	outline: none;
}

.vimsearch__row {
	display: flex;
	align-items: center;
	gap: 4px;
	padding: 6px 12px 10px;
}

.vimsearch__count {
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

.vimsearch__spacer {
	flex: 1 1 auto;
}

.vimsearch__action {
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

.vimsearch__action:hover {
	background: var(--typad-accent-hover);
}

.vimsearch__btn {
	padding: 4px 12px;
	border: none;
	border-radius: 5px;
	background: var(--typad-accent-soft);
	color: var(--typad-accent-deep);
	font-size: 12px;
	font-weight: 600;
	cursor: pointer;
	transition: background-color 0.15s ease, opacity 0.15s ease;
}

.vimsearch__btn:hover:not(:disabled) {
	background: var(--typad-accent-hover);
}

.vimsearch__btn:disabled {
	opacity: 0.4;
	cursor: default;
}

.vimsearch__status {
	padding: 0 12px 10px;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

@keyframes typad-vimsearch-in {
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
