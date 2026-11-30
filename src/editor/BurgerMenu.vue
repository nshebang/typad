<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { activeTab } from './tabs'

const emit = defineEmits<{
	close: []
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

const root = ref<HTMLElement | null>(null)

function onClickOutside(event: MouseEvent) {
	if (root.value && !root.value.contains(event.target as Node)) {
		emit('close')
	}
}

onMounted(() => document.addEventListener('click', onClickOutside))
onBeforeUnmount(() => document.removeEventListener('click', onClickOutside))

function run(action: 'open' | 'save' | 'save-as' | 'download' | 'export-as' | 'export-to' | 'export-download' | 'reset-zoom' | 'settings') {
	emit('close')
	emit(action as never)
}
</script>

<template>
	<div ref="root" class="burger-menu" role="menu">
		<button role="menuitem" @click="run('open')">Open…</button>
		<button role="menuitem" :disabled="!activeTab" @click="run('save')">Save</button>
		<button role="menuitem" :disabled="!activeTab" @click="run('save-as')">Save as…</button>
		<button role="menuitem" :disabled="!activeTab" @click="run('download')">Download</button>
		<div class="burger-menu__sep" />
		<button role="menuitem" :disabled="activeTab?.kind !== 'typ'" @click="run('export-as')">Export as "{{ activeTab?.name?.replace(/\.(typ|bib|md)$/i, '') }}.pdf"</button>
		<button role="menuitem" :disabled="activeTab?.kind !== 'typ'" @click="run('export-to')">Export to PDF…</button>
		<button role="menuitem" :disabled="activeTab?.kind !== 'typ'" @click="run('export-download')">Export and download PDF</button>
		<div class="burger-menu__sep" />
		<button role="menuitem" @click="run('reset-zoom')">Reset zoom</button>
		<button role="menuitem" @click="run('settings')">Settings</button>
	</div>
</template>

<style scoped>
.burger-menu {
	position: fixed;
	top: 88px;
	left: 8px;
	z-index: 10000;
	min-width: 220px;
	padding: px;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: 8px;
	box-shadow: var(--color-box-shadow);
	display: flex;
	flex-direction: column;
}

.burger-menu button {
	display: block;
	width: 100%;
	height: 28px !important;
	text-align: left;
	padding: 1px 2px;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-main-text);
	font-size: 13px;
	cursor: pointer;
}

.burger-menu button:hover:not(:disabled) {
	background: var(--typad-accent-hover);
}

.burger-menu button:disabled {
	opacity: 0.4;
	cursor: default;
}

.burger-menu__sep {
	height: 1px;
	margin: 4px 6px;
	background: var(--color-border);
}
</style>
