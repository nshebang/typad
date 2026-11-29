<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { getClient, getRootPath } from '@nextcloud/files/dav'
import AppIcon from './AppIcon.vue'
import { icons } from './icons'

const props = defineProps<{
	directory: string
}>()

const emit = defineEmits<{
	open: [path: string]
	'goto-line': [line: number]
	close: []
}>()

const query = ref('')
const results = ref<Array<{ name: string; path: string; type: 'file' | 'directory' }>>([])
const input = ref<HTMLInputElement | null>(null)
const selectedIndex = ref(0)

const isGoto = computed(() => {
	const q = query.value.trim()
	return q.startsWith(':') && /^:\d+$/.test(q)
})

const gotoLine = computed(() => Number(query.value.trim().slice(1)))

function davPath(path: string): string {
	const root = getRootPath().replace(/\/+$/, '')
	const clean = path.startsWith('/') ? path : `/${path}`
	return `${root}${clean}`
}

async function load(): Promise<void> {
	const q = query.value.trim()
	selectedIndex.value = 0
	if (isGoto.value) {
		results.value = []
		return
	}
	try {
		const client = getClient()
		const dir = props.directory || '/'
		const contents = (await client.getDirectoryContents(davPath(dir), { details: false })) as Array<{ basename: string; filename: string; type: 'file' | 'directory' }>
		results.value = contents
			.filter((item) => !q || item.basename.toLowerCase().includes(q.toLowerCase()))
			.map((item) => ({ name: item.basename, path: `${dir.replace(/\/$/, '')}/${item.basename}`, type: item.type === 'directory' ? 'directory' : 'file' }))
			.slice(0, 50)
	} catch {
		results.value = []
	}
}

function scrollSelectedIntoView(): void {
	void nextTick(() => {
		document.querySelector('.filesearch__item--active')?.scrollIntoView({ block: 'nearest' })
	})
}

function onInputKeydown(event: KeyboardEvent): void {
	if (event.key === 'ArrowDown') {
		event.preventDefault()
		selectedIndex.value = Math.min(selectedIndex.value + 1, results.value.length - 1)
		scrollSelectedIntoView()
	} else if (event.key === 'ArrowUp') {
		event.preventDefault()
		selectedIndex.value = Math.max(selectedIndex.value - 1, 0)
		scrollSelectedIntoView()
	} else if (event.key === 'Enter') {
		event.preventDefault()
		if (isGoto.value) {
			emit('goto-line', gotoLine.value)
			return
		}
		const item = results.value[selectedIndex.value]
		if (item) { emit('open', item.path) }
	} else if (event.key === 'Tab') {
		event.preventDefault()
		const item = results.value[selectedIndex.value]
		if (item) { query.value = item.name }
	} else if (event.key === 'Escape') {
		emit('close')
	}
}

onMounted(() => {
	input.value?.focus()
	void load()
})

watch(query, () => void load())
</script>

<template>
	<div class="filesearch-overlay" @click.self="emit('close')">
		<div class="filesearch" role="dialog" aria-label="Search files">
			<div class="filesearch__input">
				<AppIcon :icon="icons.search" />
				<input ref="input" v-model="query" placeholder="Search files in this folder (type :N to go to line)" @keydown="onInputKeydown" />
			</div>
			<div class="filesearch__results">
				<div v-if="isGoto" class="filesearch__empty">Press Enter to go to line {{ gotoLine }}</div>
				<div v-else-if="results.length === 0" class="filesearch__empty">No results</div>
				<button
					v-for="(item, index) in results"
					:key="item.path"
					class="filesearch__item"
					:class="{ 'filesearch__item--active': index === selectedIndex }"
					@mouseenter="selectedIndex = index"
					@click="emit('open', item.path)">
					<AppIcon :icon="item.type === 'directory' ? icons.folder : icons.code" />
					<span>{{ item.name }}</span>
				</button>
			</div>
		</div>
	</div>
</template>

<style scoped>
.filesearch-overlay {
	position: fixed;
	inset: 0;
	z-index: 250;
	display: flex;
	align-items: flex-start;
	justify-content: center;
	padding-top: 12vh;
	background: rgba(0, 0, 0, 0.2);
}

.filesearch {
	width: 520px;
	max-width: 90vw;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: 8px;
	box-shadow: var(--color-box-shadow);
	overflow: hidden;
}

.filesearch__input {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 10px 12px;
	color: var(--color-text-maxcontrast);
	border-bottom: none;
}

.filesearch__input input {
	flex: 1 1 auto;
	border: none;
	background: transparent;
	color: var(--color-main-text);
	font-size: 14px;
	outline: none;
}

.filesearch__results {
	max-height: 320px;
	overflow-y: auto;
	padding: 4px;
}

.filesearch__item {
	display: flex;
	align-items: center;
	gap: 8px;
	width: 100%;
	padding: 7px 10px;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-main-text);
	font-size: 13px;
	text-align: left;
	cursor: pointer;
}

.filesearch__item:hover {
	background: var(--typad-accent-hover);
}

.filesearch__item--active {
	background: var(--typad-accent-soft);
}

.filesearch__empty {
	padding: 12px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}
</style>
