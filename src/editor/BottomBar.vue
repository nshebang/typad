<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { icons } from './icons'
import { preferences } from './useEditorStore'
import { currentVimMode } from './vim'

const vimModeInfo = computed(() => currentVimMode())

defineProps<{
	status: string
	statusKind: 'idle' | 'saving' | 'saved' | 'error' | 'compiling'
	consoleOpen: boolean
	hasErrors: boolean
	zen: boolean
}>()

defineEmits<{
	'toggle-console': []
	'toggle-zen': []
}>()
</script>

<template>
	<div class="bottombar">
		<div class="bottombar__left">
			<span v-if="preferences.vimMode" class="bottombar__mode" :style="{ background: vimModeInfo.color }">{{ vimModeInfo.label }}</span>
			<span class="bottombar__status" :class="`bottombar__status--${statusKind}`">{{ status }}</span>
		</div>

		<div class="bottombar__right">
			<button
				class="bottombar__action"
				:class="{ 'bottombar__action--active': consoleOpen }"
				v-tooltip="consoleOpen ? 'Hide console' : 'Show console (Typst errors)'"
				:aria-pressed="consoleOpen"
				@click="$emit('toggle-console')">
				<AppIcon :icon="icons.terminal" />
				<span v-if="hasErrors" class="bottombar__dot" />
			</button>
			<button
				class="bottombar__action"
				:class="{ 'bottombar__action--active': zen }"
				v-tooltip="zen ? 'Exit zen mode' : 'Zen mode'"
				:aria-pressed="zen"
				@click="$emit('toggle-zen')">
				<AppIcon :icon="icons.fullscreen" />
			</button>
		</div>
	</div>
</template>

<style scoped>
.bottombar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	height: 28px;
	padding: 0 6px;
	flex: 0 0 auto;
	background: var(--color-main-background);
	border-top: none;
}

.bottombar__left {
	display: flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
}

.bottombar__mode {
	flex: 0 0 auto;
	padding: 0 7px;
	line-height: 17px;
	border-radius: 3px;
	color: #ffffff;
	font-size: 10px;
	font-weight: 700;
	letter-spacing: 0.04em;
	user-select: none;
}

.bottombar__status {
	font-size: 12px;
	color: var(--color-text-maxcontrast);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.bottombar__status--error {
	color: var(--typad-error);
}

.bottombar__status--saving,
.bottombar__status--compiling {
	color: var(--typad-accent-deep);
}

.bottombar__right {
	display: flex;
	align-items: center;
	gap: 2px;
}

.bottombar__action {
	position: relative;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 22px;
	height: 22px;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
	transition: background-color 0.15s ease, color 0.15s ease;
}

.bottombar__action:hover,
.bottombar__action--active {
	background: var(--typad-accent-hover);
}

.bottombar__action--active {
	color: var(--typad-accent-deep);
}

.bottombar__dot {
	position: absolute;
	top: 2px;
	right: 2px;
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: var(--typad-error);
}
</style>
