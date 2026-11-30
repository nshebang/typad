<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { icons } from './icons'
import { activeId, activeTab, closeTab, reorderTab, setActiveTab, tabs } from './tabs'

defineProps<{
	canPreview: boolean
	previewVisible: boolean
}>()

const emit = defineEmits<{
	'toggle-preview': []
	'open-settings': []
	open: []
	save: []
	'save-as': []
	download: []
	'export-as': []
	'export-to': []
	'export-download': []
	'reset-zoom': []
	settings: []
}>()

const menuOpen = ref(false)
const menuRoot = ref<HTMLElement | null>(null)
const dragId = ref<string | null>(null)

function onClickOutside(event: MouseEvent) {
	if (menuOpen.value && menuRoot.value && !menuRoot.value.contains(event.target as Node)) {
		menuOpen.value = false
	}
}

onMounted(() => document.addEventListener('click', onClickOutside))
onBeforeUnmount(() => document.removeEventListener('click', onClickOutside))

function run(action: 'open' | 'save' | 'save-as' | 'download' | 'export-as' | 'export-to' | 'export-download' | 'reset-zoom' | 'settings') {
	menuOpen.value = false
	emit(action as never)
}

function onDrop(targetId: string) {
	if (dragId.value && dragId.value !== targetId) {
		reorderTab(dragId.value, targetId)
	}
	dragId.value = null
}
</script>

<template>
	<div class="topbar">
		<div ref="menuRoot" class="topbar__menu">
			<button
				class="topbar__burger"
				v-tooltip="'Menu'"
				aria-label="Menu"
				:aria-expanded="menuOpen"
				@click="menuOpen = !menuOpen">
				<AppIcon :icon="icons.menu" />
			</button>

			<div v-if="menuOpen" class="menu" role="menu">
				<button role="menuitem" @click="run('open')">Open…</button>
				<button role="menuitem" :disabled="!activeTab" @click="run('save')">Save</button>
				<button role="menuitem" :disabled="!activeTab" @click="run('save-as')">Save as…</button>
				<button role="menuitem" :disabled="!activeTab" @click="run('download')">Download</button>
				<div class="menu__sep" />
				<button role="menuitem" :disabled="activeTab?.kind !== 'typ'" @click="run('export-as')">Export as "{{ activeTab?.name?.replace(/\.(typ|bib|md)$/i, '') }}.pdf"</button>
				<button role="menuitem" :disabled="activeTab?.kind !== 'typ'" @click="run('export-to')">Export to PDF…</button>
				<button role="menuitem" :disabled="activeTab?.kind !== 'typ'" @click="run('export-download')">Export and download PDF</button>
				<div class="menu__sep" />
				<button role="menuitem" @click="run('reset-zoom')">Reset zoom</button>
				<button role="menuitem" @click="run('settings')">Settings</button>
			</div>
		</div>

		<div class="topbar__tabs">
			<button
				v-for="tab in tabs"
				:key="tab.id"
				class="tab"
				:class="{ 'tab--active': tab.id === activeId }"
				draggable="true"
				@dragstart="dragId = tab.id"
				@dragend="dragId = null"
				@dragover.prevent
				@drop="onDrop(tab.id)"
				@click="setActiveTab(tab.id)">
				<span class="tab__name">{{ tab.name }}</span>
				<span
					class="tab__close"
					role="button"
					v-tooltip="'Close'"
					:aria-label="`Close ${tab.name}`"
					@click.stop="closeTab(tab.id)">
					<AppIcon :icon="icons.close" :size="10" />
				</span>
			</button>
		</div>

		<div class="topbar__right">
			<button
				v-if="canPreview"
				class="topbar__action"
				:class="{ 'topbar__action--active': previewVisible }"
				v-tooltip="previewVisible ? 'Hide preview (Ctrl+T)' : 'Show preview (Ctrl+T)'"
				:aria-pressed="previewVisible"
				@click="$emit('toggle-preview')">
				<AppIcon :icon="icons.eye" />
			</button>
			<button class="topbar__action" v-tooltip="'Settings (Ctrl+,)'" @click="$emit('open-settings')">
				<AppIcon :icon="icons.settings" />
			</button>
		</div>
	</div>
</template>

<style scoped>
.topbar {
	display: flex;
	align-items: center;
	gap: 4px;
	height: 28px;
	padding: 0 4px;
	flex: 0 0 auto;
	background: var(--color-main-background);
	border-bottom: none;
}

.topbar__menu {
	position: relative;
	flex: 0 0 auto;
}

.topbar__burger,
.topbar__action {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 24px;
	height: 24px;
	flex-shrink: 0;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
	transition: background-color 0.15s ease, color 0.15s ease;
}

.topbar__burger:hover,
.topbar__action:hover,
.topbar__action--active {
	background: var(--typad-accent-hover);
}

.topbar__action--active {
	color: var(--typad-accent-deep);
}

.topbar__burger:focus-visible,
.topbar__action:focus-visible {
	outline: 2px solid var(--typad-accent-muted);
	outline-offset: 1px;
}

.menu {
	position: absolute;
	top: 100%;
	left: 0;
	z-index: 10000;
	margin-top: 2px;
	min-width: 200px;
	padding: 1px;
	background: var(--color-main-background);
	border: none;
	border-radius: 7px;
	box-shadow: var(--color-box-shadow);
	display: flex;
	flex-direction: column;
}

.menu button {
	display: block;
	width: 100%;
	text-align: left;
	padding: 2px 9px;
	border: none;
	border-radius: 4px;
	background: transparent;
	color: var(--color-main-text);
	font-size: 12px;
	line-height: 1.15;
	cursor: pointer;
	transition: background-color 0.15s ease;
}

.menu button:hover:not(:disabled) {
	background: var(--typad-accent-hover);
}

.menu button:disabled {
	opacity: 0.4;
	cursor: default;
}

.menu__sep {
	height: 1px;
	margin: 2px 6px;
	background: var(--color-border);
}

.topbar__tabs {
	display: flex;
	align-items: center;
	gap: 2px;
	flex: 1 1 auto;
	min-width: 0;
	overflow-x: auto;
	scrollbar-width: none;
}

.topbar__tabs::-webkit-scrollbar {
	display: none;
}

.tab {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	height: 22px;
	padding: 0 4px 0 8px;
	flex-shrink: 0;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-text-maxcontrast);
	font-size: 12px;
	cursor: pointer;
	white-space: nowrap;
	transition: background-color 0.15s ease, color 0.15s ease;
}

.tab--active {
	background: var(--typad-accent-soft);
	color: var(--color-main-text);
}

.tab:hover {
	background: var(--typad-accent-hover);
}

.tab__name {
	max-width: 150px;
	overflow: hidden;
	text-overflow: ellipsis;
}

.tab__close {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 14px;
	height: 14px;
	border-radius: 3px;
	color: var(--color-text-maxcontrast);
}

.tab__close:hover {
	background: var(--typad-accent-muted);
	color: var(--color-main-text);
}

.topbar__right {
	display: flex;
	align-items: center;
	gap: 2px;
	flex: 0 0 auto;
}
</style>
