<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { icons } from './icons'

const props = defineProps<{
	initialPath: string
}>()

const emit = defineEmits<{
	save: [path: string]
	close: []
}>()

const path = ref(props.initialPath)
const inputEl = ref<HTMLInputElement | null>(null)

function submit(): void {
	const value = path.value.trim()
	if (value) {
		emit('save', value)
	}
}

function onKeydown(event: KeyboardEvent): void {
	if (event.key === 'Enter') {
		event.preventDefault()
		submit()
	} else if (event.key === 'Escape') {
		emit('close')
	}
}

onMounted(() => {
	void nextTick(() => {
		inputEl.value?.focus()
		inputEl.value?.select()
	})
})
</script>

<template>
	<div class="saveas-overlay" @click.self="emit('close')">
		<div class="saveas" role="dialog" aria-label="Save as">
			<div class="saveas__header">
				<span class="saveas__icon">
					<AppIcon :icon="icons.folder" :size="16" />
				</span>
				<span>Save as</span>
			</div>

			<div class="saveas__body">
				<input
					ref="inputEl"
					v-model="path"
					class="saveas__input"
					placeholder="/path/to/file.typ"
					aria-label="Save path"
					spellcheck="false"
					@keydown="onKeydown" />
				<span class="saveas__hint">Relative paths resolve from the current folder.</span>
			</div>

			<div class="saveas__actions">
				<button class="saveas__btn saveas__btn--ghost" @click="emit('close')">Cancel</button>
				<button class="saveas__btn saveas__btn--primary" :disabled="!path.trim()" @click="submit">Save</button>
			</div>
		</div>
	</div>
</template>

<style scoped>
.saveas-overlay {
	position: fixed;
	inset: 0;
	z-index: 270;
	display: flex;
	align-items: flex-start;
	justify-content: center;
	padding-top: 12vh;
	background: rgba(0, 0, 0, 0.2);
}

.saveas {
	width: 440px;
	max-width: 92vw;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: 8px;
	box-shadow: var(--color-box-shadow);
	overflow: hidden;
	animation: typad-saveas-in 0.14s ease;
}

.saveas__header {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 12px 14px;
	font-size: 14px;
	font-weight: 600;
	border-bottom: none;
}

.saveas__icon {
	display: inline-flex;
	color: var(--typad-accent);
}

.saveas__body {
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding: 0 14px 12px;
}

.saveas__input {
	padding: 7px 10px;
	border: 1px solid var(--color-border);
	border-radius: 6px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 13px;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	outline: none;
}

.saveas__input:focus-visible {
	border-color: var(--typad-accent);
}

.saveas__hint {
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

.saveas__actions {
	display: flex;
	justify-content: flex-end;
	gap: 8px;
	padding: 10px 14px;
	border-top: none;
}

.saveas__btn {
	padding: 6px 14px;
	border: none;
	border-radius: 6px;
	font-size: 13px;
	font-weight: 600;
	cursor: pointer;
	transition: background-color 0.15s ease, opacity 0.15s ease;
}

.saveas__btn--ghost {
	background: transparent;
	color: var(--color-main-text);
}

.saveas__btn--ghost:hover {
	background: var(--typad-accent-hover);
}

.saveas__btn--primary {
	background: var(--typad-accent-soft);
	color: var(--typad-accent-deep);
}

.saveas__btn--primary:hover:not(:disabled) {
	background: var(--typad-accent-hover);
}

.saveas__btn--primary:disabled {
	opacity: 0.4;
	cursor: default;
}

@keyframes typad-saveas-in {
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
