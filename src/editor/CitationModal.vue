<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { icons } from './icons'
import { loadBibliographyEntries, parseBibliographies, type BibEntryInfo, type BibliographySource } from './cite'

const props = defineProps<{
	source: string
	directory: string
}>()

const emit = defineEmits<{
	insert: [text: string]
	close: []
}>()

const FORMS = [
	{ id: 'full', label: 'Full citation' },
	{ id: 'page', label: 'With page' },
	{ id: 'chapter', label: 'With chapter' },
	{ id: 'year', label: 'Year only' },
	{ id: 'author', label: 'Author only' },
	{ id: 'prose', label: 'Prose (inline)' },
] as const

type CiteForm = (typeof FORMS)[number]['id']

const step = ref<'bibliography' | 'entry' | 'cite'>('bibliography')
const bibliographies = ref<BibliographySource[]>([])
const selectedBib = ref<string | null>(null)
const entries = ref<BibEntryInfo[]>([])
const entryQuery = ref('')
const loading = ref(false)
const error = ref('')
const selectedKey = ref<string | null>(null)
const citeForm = ref<CiteForm>('full')
const page = ref('')
const chapter = ref('')

const filteredEntries = computed(() => {
	const q = entryQuery.value.trim().toLowerCase()
	if (!q) {
		return entries.value
	}
	return entries.value.filter((entry) =>
		[entry.key, entry.title, entry.author, entry.year].some((v) => v.toLowerCase().includes(q)),
	)
})

const selectedEntry = computed(() => entries.value.find((entry) => entry.key === selectedKey.value) ?? null)

const canInsert = computed(() => {
	if (citeForm.value === 'page' && page.value.trim() === '') {
		return false
	}
	if (citeForm.value === 'chapter' && chapter.value.trim() === '') {
		return false
	}
	return true
})

const preview = computed(() => {
	if (!selectedKey.value) {
		return ''
	}
	switch (citeForm.value) {
		case 'page':
			return `@${selectedKey.value}[p. ${page.value || '…'}]`
		case 'chapter':
			return `@${selectedKey.value}[ch. ${chapter.value || '…'}]`
		case 'year':
			return `#cite(<${selectedKey.value}>, form: "year")`
		case 'author':
			return `#cite(<${selectedKey.value}>, form: "author")`
		case 'prose':
			return `#cite(<${selectedKey.value}>, form: "prose")`
		default:
			return `@${selectedKey.value}`
	}
})

function chooseBib(bib: BibliographySource): void {
	selectedBib.value = bib.path
	loading.value = true
	error.value = ''
	void loadBibliographyEntries(props.directory, bib.path)
		.then((list) => {
			entries.value = list
			step.value = 'entry'
		})
		.catch((e) => {
			error.value = e instanceof Error ? e.message : String(e)
		})
		.finally(() => {
			loading.value = false
		})
}

function chooseEntry(key: string): void {
	selectedKey.value = key
	step.value = 'cite'
}

function insert(): void {
	if (!canInsert.value) {
		return
	}
	emit('insert', preview.value)
	emit('close')
}

onMounted(() => {
	bibliographies.value = parseBibliographies(props.source)
})
</script>

<template>
	<div class="cite-overlay" @click.self="emit('close')">
		<div class="cite" role="dialog" aria-label="Insert citation">
			<div class="cite__header">
				<span class="cite__title">Insert citation</span>
				<button class="cite__close" v-tooltip="'Close (Esc)'" aria-label="Close" @click="emit('close')">
					<AppIcon :icon="icons.close" :size="14" />
				</button>
			</div>

			<div v-if="bibliographies.length === 0" class="cite__body">
				<div class="cite__notice">
					<p class="cite__notice-title">No bibliography yet</p>
					<p class="cite__hint">
						Add a <code>#bibliography("file.bib")</code> call to your document first, then insert a citation.
					</p>
				</div>
			</div>

			<div v-else-if="step === 'bibliography'" class="cite__body">
				<p class="cite__label">Which bibliography?</p>
				<button v-for="bib in bibliographies" :key="bib.path" class="cite__option" @click="chooseBib(bib)">
					<AppIcon :icon="icons.folder" :size="14" />
					<span class="cite__option-text">{{ bib.label }}</span>
				</button>
			</div>

			<div v-else-if="step === 'entry'" class="cite__body">
				<div class="cite__row">
					<button class="cite__back" @click="step = 'bibliography'">← Back</button>
					<input v-model="entryQuery" class="cite__search" placeholder="Filter entries…" spellcheck="false" />
				</div>
				<div v-if="loading" class="cite__hint">Loading entries…</div>
				<div v-else-if="error" class="cite__error">{{ error }}</div>
				<div v-else class="cite__entries">
					<button
						v-for="entry in filteredEntries"
						:key="entry.key"
						class="cite__entry"
						@click="chooseEntry(entry.key)">
						<span class="cite__entry-primary">{{ entry.title || entry.key }}</span>
						<span class="cite__entry-secondary">{{ entry.key }} · {{ [entry.author, entry.year].filter(Boolean).join(', ') || entry.type }}</span>
					</button>
					<div v-if="filteredEntries.length === 0" class="cite__hint">No entries match.</div>
				</div>
			</div>

			<div v-else class="cite__body">
				<button class="cite__back" @click="step = 'entry'">← Back</button>

				<p class="cite__label">Cite “{{ selectedEntry?.title || selectedKey }}” as:</p>

				<div class="cite__forms">
					<label v-for="form in FORMS" :key="form.id" class="cite__form">
						<input v-model="citeForm" type="radio" :value="form.id" />
						<span>{{ form.label }}</span>
					</label>
				</div>

				<div v-if="citeForm === 'page'" class="cite__field">
					<input v-model="page" placeholder="Page, e.g. 42 or 42–45" spellcheck="false" />
				</div>
				<div v-if="citeForm === 'chapter'" class="cite__field">
					<input v-model="chapter" placeholder="Chapter, e.g. 3" spellcheck="false" />
				</div>

				<div class="cite__preview"><code>{{ preview }}</code></div>

				<button class="cite__insert" :disabled="!canInsert" @click="insert">Insert citation</button>
			</div>
		</div>
	</div>
</template>

<style scoped>
.cite-overlay {
	position: fixed;
	inset: 0;
	z-index: 265;
	display: flex;
	align-items: flex-start;
	justify-content: center;
	padding-top: 9vh;
	background: rgba(0, 0, 0, 0.2);
}

.cite {
	width: 440px;
	max-width: 92vw;
	max-height: 80vh;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: 9px;
	box-shadow: var(--color-box-shadow);
	overflow: hidden;
	display: flex;
	flex-direction: column;
	animation: typad-cite-in 0.14s ease;
}

.cite__header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 11px 14px;
	border-bottom: none;
	flex: 0 0 auto;
}

.cite__title {
	font-size: 14px;
	font-weight: 600;
}

.cite__close {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 26px;
	height: 26px;
	border: none;
	border-radius: 6px;
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
	transition: background-color 0.15s ease;
}

.cite__close:hover {
	background: var(--typad-accent-hover);
}

.cite__body {
	padding: 2px 14px 14px;
	overflow-y: auto;
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cite__label {
	margin: 4px 0 0;
	font-size: 12px;
	font-weight: 600;
	color: var(--color-text-maxcontrast);
}

.cite__option {
	display: flex;
	align-items: center;
	gap: 10px;
	width: 100%;
	padding: 8px 10px;
	border: none;
	border-radius: 6px;
	background: transparent;
	color: var(--color-main-text);
	font-size: 13px;
	text-align: left;
	cursor: pointer;
	transition: background-color 0.15s ease;
}

.cite__option:hover {
	background: var(--typad-accent-hover);
}

.cite__option-text {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
}

.cite__row {
	display: flex;
	align-items: center;
	gap: 8px;
}

.cite__back {
	padding: 4px 8px;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-main-text);
	font-size: 12px;
	cursor: pointer;
	flex: 0 0 auto;
	transition: background-color 0.15s ease;
}

.cite__back:hover {
	background: var(--typad-accent-hover);
}

.cite__search {
	flex: 1 1 auto;
	min-width: 0;
	padding: 5px 8px;
	border: 1px solid var(--color-border);
	border-radius: 5px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 13px;
	outline: none;
}

.cite__search:focus-visible {
	border-color: var(--typad-accent);
}

.cite__entries {
	display: flex;
	flex-direction: column;
	gap: 2px;
	max-height: 40vh;
	overflow-y: auto;
}

.cite__entry {
	display: flex;
	flex-direction: column;
	gap: 1px;
	width: 100%;
	padding: 7px 10px;
	border: none;
	border-radius: 6px;
	background: transparent;
	color: var(--color-main-text);
	text-align: left;
	cursor: pointer;
	transition: background-color 0.15s ease;
}

.cite__entry:hover {
	background: var(--typad-accent-hover);
}

.cite__entry-primary {
	font-size: 13px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cite__entry-secondary {
	font-size: 11px;
	color: var(--color-text-maxcontrast);
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cite__forms {
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.cite__form {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 6px 8px;
	border-radius: 6px;
	cursor: pointer;
	font-size: 13px;
	color: var(--color-main-text);
}

.cite__form:hover {
	background: var(--typad-accent-hover);
}

.cite__form input[type='radio'] {
	accent-color: var(--typad-accent);
	margin: 0;
}

.cite__field input {
	width: 100%;
	padding: 5px 8px;
	border: 1px solid var(--color-border);
	border-radius: 5px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 13px;
	outline: none;
}

.cite__field input:focus-visible {
	border-color: var(--typad-accent);
}

.cite__preview {
	padding: 8px 10px;
	border-radius: 6px;
	background: var(--color-background-darker, var(--color-main-background));
	border: 1px solid var(--color-border);
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	font-size: 12px;
	color: var(--typad-accent-deep);
	word-break: break-all;
}

.cite__insert {
	align-self: flex-end;
	padding: 6px 14px;
	border: none;
	border-radius: 6px;
	background: var(--typad-accent-soft);
	color: var(--typad-accent-deep);
	font-size: 13px;
	font-weight: 600;
	cursor: pointer;
	transition: background-color 0.15s ease, opacity 0.15s ease;
}

.cite__insert:hover:not(:disabled) {
	background: var(--typad-accent-hover);
}

.cite__insert:disabled {
	opacity: 0.4;
	cursor: default;
}

.cite__notice {
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding: 10px 0;
}

.cite__notice-title {
	margin: 0;
	font-size: 14px;
	font-weight: 600;
}

.cite__hint {
	margin: 0;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
	line-height: 1.5;
}

.cite__error {
	font-size: 12px;
	color: var(--typad-error);
}

@keyframes typad-cite-in {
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
