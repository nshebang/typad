<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { icons } from './icons'
import { BIB_ENTRY_TYPES, makeId, parseBib, serializeBib, type BibItem } from './bib'

const props = defineProps<{
	modelValue: string
}>()

const emit = defineEmits<{
	'update:modelValue': [value: string]
}>()

const items = ref<BibItem[]>(parseBib(props.modelValue))
const macrosOpen = ref(false)
const addOpen = ref(false)
const addRoot = ref<HTMLElement | null>(null)
let emitting = false

const entries = computed(() => items.value.filter((item): item is Extract<BibItem, { kind: 'entry' }> => item.kind === 'entry'))
const stringMacros = computed(() => items.value.filter((item): item is Extract<BibItem, { kind: 'string' }> => item.kind === 'string'))
const preambles = computed(() => items.value.filter((item): item is Extract<BibItem, { kind: 'preamble' }> => item.kind === 'preamble'))

watch(() => props.modelValue, (value) => {
	if (emitting) {
		return
	}
	items.value = parseBib(value)
})

function commit(): void {
	const text = serializeBib(items.value)
	emitting = true
	emit('update:modelValue', text)
	nextTick(() => { emitting = false })
}

function addBlock(type: string): void {
	items.value.push({
		kind: 'entry',
		id: makeId(),
		type,
		key: 'key',
		fields: [{ id: makeId(), name: 'title', value: '' }],
	})
	addOpen.value = false
	commit()
}

function onClickOutside(event: MouseEvent): void {
	if (addOpen.value && addRoot.value && !addRoot.value.contains(event.target as Node)) {
		addOpen.value = false
	}
}

onMounted(() => document.addEventListener('click', onClickOutside))
onBeforeUnmount(() => document.removeEventListener('click', onClickOutside))

function addString(): void {
	items.value.push({ kind: 'string', id: makeId(), name: 'name', value: '' })
	commit()
}

function addPreamble(): void {
	items.value.push({ kind: 'preamble', id: makeId(), value: '' })
	commit()
}

function removeBlock(id: string): void {
	items.value = items.value.filter((item) => item.id !== id)
	commit()
}

function addField(entryId: string): void {
	const entry = items.value.find((item) => item.id === entryId)
	if (entry && entry.kind === 'entry') {
		entry.fields.push({ id: makeId(), name: 'field', value: '' })
		commit()
	}
}

function removeField(entryId: string, fieldId: string): void {
	const entry = items.value.find((item) => item.id === entryId)
	if (entry && entry.kind === 'entry') {
		entry.fields = entry.fields.filter((field) => field.id !== fieldId)
		commit()
	}
}
</script>

<template>
	<div class="bib">
		<div class="bib__toolbar">
			<div ref="addRoot" class="bib__addwrap">
				<button class="bib__toolbar-btn bib__toolbar-btn--primary" :class="{ 'bib__toolbar-btn--active': addOpen }" @click="addOpen = !addOpen">
					<AppIcon :icon="icons.plus" :size="13" />
					Add block
				</button>
				<div v-if="addOpen" class="bib__addmenu" role="menu">
					<button
						v-for="type in BIB_ENTRY_TYPES"
						:key="type.type"
						class="bib__additem"
						role="menuitem"
						@click="addBlock(type.type)">
						<span class="bib__additem-icon">
							<AppIcon :icon="type.icon" :size="16" />
						</span>
						<span class="bib__additem-text">
							<span class="bib__additem-name">{{ type.name }}</span>
							<span class="bib__additem-desc">{{ type.description }}</span>
						</span>
						<span class="bib__additem-type">@{{ type.type }}</span>
					</button>
				</div>
			</div>
			<button class="bib__toolbar-btn" :class="{ 'bib__toolbar-btn--active': macrosOpen }" @click="macrosOpen = !macrosOpen">
				<AppIcon :icon="macrosOpen ? icons.chevronDown : icons.chevronRight" :size="13" />
				Macros
			</button>
		</div>

		<div v-if="macrosOpen" class="bib__macros">
			<div class="bib__macros-head">
				<span class="bib__macros-title">Macros</span>
				<div class="bib__macros-actions">
					<button class="bib__toolbar-btn" @click="addString">
						<AppIcon :icon="icons.plus" :size="12" />
						@string
					</button>
					<button class="bib__toolbar-btn" @click="addPreamble">
						<AppIcon :icon="icons.plus" :size="12" />
						@preamble
					</button>
				</div>
			</div>

			<div v-if="stringMacros.length === 0 && preambles.length === 0" class="bib__empty">No macros</div>

			<div v-for="macro in stringMacros" :key="macro.id" class="bib__macro">
				<span class="bib__macro-type">@string</span>
				<input v-model="macro.name" class="bib__macro-name" aria-label="Macro name" @input="commit" />
				<span class="bib__eq">=</span>
				<input v-model="macro.value" class="bib__macro-value" aria-label="Macro value" @input="commit" />
				<button class="bib__icon-btn" v-tooltip="'Remove macro'" @click="removeBlock(macro.id)">
					<AppIcon :icon="icons.close" :size="12" />
				</button>
			</div>

			<div v-for="macro in preambles" :key="macro.id" class="bib__macro">
				<span class="bib__macro-type">@preamble</span>
				<input v-model="macro.value" class="bib__macro-value" aria-label="Preamble value" @input="commit" />
				<button class="bib__icon-btn" v-tooltip="'Remove macro'" @click="removeBlock(macro.id)">
					<AppIcon :icon="icons.close" :size="12" />
				</button>
			</div>
		</div>

		<div class="bib__blocks">
			<div v-for="entry in entries" :key="entry.id" class="bib__block">
				<div class="bib__block-head">
					<span class="bib__at">@</span>
					<input v-model="entry.type" class="bib__type-input" aria-label="Entry type" @input="commit" />
					<span class="bib__brace">{</span>
					<input v-model="entry.key" class="bib__key-input" aria-label="Entry key" @input="commit" />
					<span class="bib__brace">}</span>
					<span class="bib__spacer" />
					<button class="bib__icon-btn" v-tooltip="'Add field'" @click="addField(entry.id)">
						<AppIcon :icon="icons.plus" :size="13" />
					</button>
					<button class="bib__icon-btn bib__icon-btn--danger" v-tooltip="'Remove block'" @click="removeBlock(entry.id)">
						<AppIcon :icon="icons.trash" :size="13" />
					</button>
				</div>

				<div class="bib__fields">
					<div v-if="entry.fields.length === 0" class="bib__empty">No fields</div>
					<div v-for="field in entry.fields" :key="field.id" class="bib__field">
						<input v-model="field.name" class="bib__field-name" placeholder="field" aria-label="Field name" @input="commit" />
						<span class="bib__eq">=</span>
						<input v-model="field.value" class="bib__field-value" :placeholder="field.name" aria-label="Field value" @input="commit" />
						<button class="bib__icon-btn" v-tooltip="'Remove field'" @click="removeField(entry.id, field.id)">
							<AppIcon :icon="icons.close" :size="12" />
						</button>
					</div>
				</div>
			</div>

			<div v-if="entries.length === 0" class="bib__empty bib__empty--blocks">No entries — add a block to get started.</div>
		</div>
	</div>
</template>

<style scoped>
.bib {
	display: flex;
	flex-direction: column;
	flex: 1 1 50%;
	min-width: 0;
	min-height: 0;
	background: var(--color-main-background);
}

.bib__toolbar {
	display: flex;
	align-items: center;
	gap: 6px;
	flex: 0 0 auto;
	padding: 6px 8px;
	border-bottom: none;
}

.bib__addwrap {
	position: relative;
}

.bib__toolbar-btn--primary {
	color: var(--typad-accent-deep);
}

.bib__addmenu {
	position: absolute;
	top: 100%;
	left: 0;
	z-index: 1000;
	margin-top: 3px;
	width: 320px;
	max-height: 60vh;
	overflow-y: auto;
	padding: 3px;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: 8px;
	box-shadow: var(--color-box-shadow);
	display: flex;
	flex-direction: column;
}

.bib__additem {
	display: flex;
	align-items: center;
	gap: 10px;
	width: 100%;
	padding: 7px 9px;
	border: none;
	border-radius: 6px;
	background: transparent;
	color: var(--color-main-text);
	text-align: left;
	cursor: pointer;
	transition: background-color 0.15s ease;
}

.bib__additem:hover {
	background: var(--typad-accent-hover);
}

.bib__additem-icon {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 22px;
	flex: 0 0 auto;
	color: var(--typad-accent-deep);
}

.bib__additem-text {
	display: flex;
	flex-direction: column;
	min-width: 0;
	flex: 1 1 auto;
}

.bib__additem-name {
	font-size: 13px;
	font-weight: 600;
	line-height: 1.3;
}

.bib__additem-desc {
	font-size: 11px;
	color: var(--color-text-maxcontrast);
	line-height: 1.3;
}

.bib__additem-type {
	flex: 0 0 auto;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	font-size: 11px;
	color: var(--color-text-maxcontrast);
}
.bib__toolbar-btn {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 3px 9px;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-main-text);
	font-size: 12px;
	cursor: pointer;
	transition: background-color 0.15s ease;
}

.bib__toolbar-btn:hover,
.bib__toolbar-btn--active {
	background: var(--typad-accent-hover);
}

.bib__macros {
	flex: 0 0 auto;
	padding: 6px 8px;
	border-bottom: 1px solid var(--color-border);
	background: var(--color-background-darker, var(--color-main-background));
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.bib__macros-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.bib__macros-title {
	font-size: 11px;
	font-weight: 700;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	color: var(--color-text-maxcontrast);
}

.bib__macros-actions {
	display: flex;
	gap: 2px;
}

.bib__macro {
	display: flex;
	align-items: center;
	gap: 6px;
}

.bib__macro-type {
	flex: 0 0 auto;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	font-size: 12px;
	color: var(--typad-accent-deep);
}

.bib__macro-name {
	width: 140px;
}

.bib__blocks {
	flex: 1 1 auto;
	min-height: 0;
	overflow-y: auto;
	padding: 8px;
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.bib__block {
	display: flex;
	flex-direction: column;
}

.bib__block-head {
	display: flex;
	align-items: center;
	gap: 3px;
	padding: 4px 4px 6px;
}

.bib__at,
.bib__brace {
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	color: var(--typad-accent-deep);
	font-weight: 600;
}

.bib__type-input {
	width: 110px;
	font-weight: 600;
	color: var(--typad-accent-deep);
}

.bib__key-input {
	flex: 0 1 auto;
	min-width: 80px;
}

.bib__type-input,
.bib__key-input,
.bib__macro-name,
.bib__macro-value,
.bib__field-name,
.bib__field-value {
	padding: 3px 7px;
	border: 1px solid transparent;
	border-radius: 4px;
	background: transparent;
	color: var(--color-main-text);
	font-size: 13px;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	outline: none;
}

.bib__type-input:hover,
.bib__key-input:hover,
.bib__macro-name:hover,
.bib__macro-value:hover,
.bib__field-name:hover,
.bib__field-value:hover {
	border-color: var(--color-border);
}

.bib__type-input:focus-visible,
.bib__key-input:focus-visible,
.bib__macro-name:focus-visible,
.bib__macro-value:focus-visible,
.bib__field-name:focus-visible,
.bib__field-value:focus-visible {
	border-color: var(--typad-accent);
	background: var(--color-main-background);
}

.bib__spacer {
	flex: 1 1 auto;
}

.bib__icon-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 22px;
	height: 22px;
	flex: 0 0 auto;
	border: none;
	border-radius: 4px;
	background: transparent;
	color: var(--color-text-maxcontrast);
	cursor: pointer;
	transition: background-color 0.15s ease, color 0.15s ease;
}

.bib__icon-btn:hover {
	background: var(--typad-accent-hover);
	color: var(--color-main-text);
}

.bib__icon-btn--danger:hover {
	background: rgba(233, 50, 45, 0.12);
	color: var(--typad-error);
}

.bib__fields {
	display: flex;
	flex-direction: column;
	gap: 3px;
	margin-left: 10px;
	padding-left: 12px;
	border-left: 1px solid var(--color-border);
}

.bib__field {
	display: flex;
	align-items: center;
	gap: 6px;
}

.bib__eq {
	flex: 0 0 auto;
	color: var(--color-text-maxcontrast);
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	font-size: 13px;
}

.bib__field-name {
	flex: 0 0 auto;
	width: 130px;
	color: var(--color-text-maxcontrast);
}

.bib__field-value {
	flex: 1 1 auto;
	min-width: 0;
}

.bib__empty {
	padding: 10px;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

.bib__empty--blocks {
	text-align: center;
}
</style>
